terraform {
  required_version = ">= 1.6.0"

  required_providers {
    aws = {
      source  = "hashicorp/aws"
      version = "~> 5.0"
    }
  }
}

provider "aws" {
  region = var.aws_region
}

data "aws_vpc" "default" {
  default = true
}

data "aws_subnets" "default" {
  filter {
    name   = "vpc-id"
    values = [data.aws_vpc.default.id]
  }
}

data "aws_ami" "al2023" {
  most_recent = true
  owners      = ["amazon"]

  filter {
    name   = "name"
    values = ["al2023-ami-2023*-x86_64"]
  }
}

locals {
  lab_subnets = slice(sort(data.aws_subnets.default.ids), 0, 2)
}

# 1. Least-Privilege Security Groups: Internet -> ALB:80 -> EC2:3000 -> ElastiCache:6379
resource "aws_security_group" "alb_sg" {
  name        = "${var.project_name}-alb-sg"
  description = "Allow HTTP 80 from the internet to the ALB."
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description = "HTTP from internet"
    from_port   = 80
    to_port     = 80
    protocol    = "tcp"
    cidr_blocks = ["0.0.0.0/0"]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name    = "${var.project_name}-alb-sg"
    Project = var.project_name
    Lab     = "ephemeral-alb"
  }
}

resource "aws_security_group" "ec2_sg" {
  name        = "${var.project_name}-ec2-targets-sg"
  description = "Allow port 3000 ONLY from the ALB security group."
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description     = "App traffic from ALB only"
    from_port       = 3000
    to_port         = 3000
    protocol        = "tcp"
    security_groups = [aws_security_group.alb_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name    = "${var.project_name}-ec2-targets-sg"
    Project = var.project_name
    Lab     = "ephemeral-alb"
  }
}

resource "aws_security_group" "valkey_sg" {
  name        = "${var.project_name}-valkey-sg"
  description = "Allow Valkey 6379 ONLY from the EC2 targets security group."
  vpc_id      = data.aws_vpc.default.id

  ingress {
    description     = "Valkey from EC2 targets only"
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [aws_security_group.ec2_sg.id]
  }

  egress {
    from_port   = 0
    to_port     = 0
    protocol    = "-1"
    cidr_blocks = ["0.0.0.0/0"]
  }

  tags = {
    Name    = "${var.project_name}-valkey-sg"
    Project = var.project_name
    Lab     = "ephemeral-alb"
  }
}

# 2. Amazon ElastiCache (Valkey) — shared cache & Bedrock rate-limit store inside the VPC
resource "aws_elasticache_subnet_group" "valkey" {
  name       = "${var.project_name}-valkey-subnets"
  subnet_ids = local.lab_subnets
}

resource "aws_elasticache_replication_group" "valkey" {
  replication_group_id = "${var.project_name}-valkey"
  description          = "Ephemeral Valkey cache and Bedrock rate-limit store for RichMart ALB lab."
  engine               = "valkey"
  node_type            = "cache.t4g.micro"
  num_cache_clusters   = 1
  port                 = 6379
  subnet_group_name    = aws_elasticache_subnet_group.valkey.name
  security_group_ids   = [aws_security_group.valkey_sg.id]

  tags = {
    Name    = "${var.project_name}-valkey"
    Project = var.project_name
    Lab     = "ephemeral-alb"
  }
}

# 3. Application Load Balancer + Target Group (/api/health)
resource "aws_lb" "main" {
  name               = "${var.project_name}-alb"
  internal           = false
  load_balancer_type = "application"
  security_groups    = [aws_security_group.alb_sg.id]
  subnets            = local.lab_subnets

  tags = {
    Name    = "${var.project_name}-alb"
    Project = var.project_name
    Lab     = "ephemeral-alb"
  }
}

resource "aws_lb_target_group" "web" {
  name     = "${var.project_name}-web-tg"
  port     = 3000
  protocol = "HTTP"
  vpc_id   = data.aws_vpc.default.id

  health_check {
    path                = "/api/health"
    protocol            = "HTTP"
    matcher             = "200"
    interval            = 10
    timeout             = 5
    healthy_threshold   = 2
    unhealthy_threshold = 2
  }

  tags = {
    Name    = "${var.project_name}-web-tg"
    Project = var.project_name
    Lab     = "ephemeral-alb"
  }
}

resource "aws_lb_listener" "http" {
  load_balancer_arn = aws_lb.main.arn
  port              = 80
  protocol          = "HTTP"

  default_action {
    type             = "forward"
    target_group_arn = aws_lb_target_group.web.arn
  }
}

# 4. 2x t3.micro EC2 Targets running RichMart Docker container
resource "aws_instance" "web_node" {
  count                       = 2
  ami                         = data.aws_ami.al2023.id
  instance_type               = var.instance_type
  subnet_id                   = local.lab_subnets[count.index]
  vpc_security_group_ids      = [aws_security_group.ec2_sg.id]
  associate_public_ip_address = true
  user_data_replace_on_change = true

  root_block_device {
    volume_size = 20
    volume_type = "gp3"
  }

  user_data = <<-EOF
    #!/bin/bash
    set -euo pipefail
    fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile
    dnf update -y
    dnf install -y docker git
    systemctl enable --now docker

    INSTANCE_NAME="${var.project_name}-node-${count.index + 1}"
    REDIS_URL="redis://${aws_elasticache_replication_group.valkey.primary_endpoint_address}:6379"

    if [ -n "${var.container_image}" ]; then
      docker pull "${var.container_image}"
      IMAGE_TAG="${var.container_image}"
    else
      git clone --depth 1 "${var.repo_url}" /opt/richmart
      docker build -t richmart-web:lab /opt/richmart
      IMAGE_TAG="richmart-web:lab"
    fi

    docker run -d \
      --name richmart-web \
      --restart unless-stopped \
      -p 3000:3000 \
      -e INSTANCE_NAME="$INSTANCE_NAME" \
      -e REDIS_URL="$REDIS_URL" \
      -e DATABASE_URL="${var.database_url}" \
      -e SQS_QUEUE_URL="${var.sqs_queue_url}" \
      -e BEDROCK_REGION="${var.aws_region}" \
      -e BEDROCK_MODEL_ID="${var.bedrock_model_id}" \
      "$IMAGE_TAG"
  EOF

  tags = {
    Name    = "${var.project_name}-node-${count.index + 1}"
    Project = var.project_name
    Lab     = "ephemeral-alb"
  }
}

resource "aws_lb_target_group_attachment" "web_node" {
  count            = 2
  target_group_arn = aws_lb_target_group.web.arn
  target_id        = aws_instance.web_node[count.index].id
  port             = 3000
}
