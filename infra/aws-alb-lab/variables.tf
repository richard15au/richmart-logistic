variable "aws_region" {
  description = "AWS region for the ephemeral ALB + ElastiCache lab."
  type        = string
  default     = "ap-southeast-2"
}

variable "project_name" {
  description = "Prefix for all lab resources."
  type        = string
  default     = "richmart"
}

variable "instance_type" {
  description = "Free-Tier-eligible EC2 instance type for the 2 app targets."
  type        = string
  default     = "t3.micro"
}

variable "repo_url" {
  description = "Git repo URL built on EC2 when container_image is empty."
  type        = string
  default     = "https://github.com/richard15au/richmart-logistic.git"
}

variable "container_image" {
  description = "Pre-built Docker image pulled by t3.micro targets for fast ~30s boot."
  type        = string
  default     = "ghcr.io/richard15au/richmart-web:latest"
}

variable "database_url" {
  description = "Amazon RDS PostgreSQL connection string."
  type        = string
  sensitive   = true
}

variable "sqs_queue_url" {
  description = "Optional SQS queue URL from infra/aws-sqs."
  type        = string
  default     = ""
}

variable "bedrock_model_id" {
  description = "Amazon Bedrock model ID."
  type        = string
  default     = "apac.amazon.nova-lite-v1:0"
}
