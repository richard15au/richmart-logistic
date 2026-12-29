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
  description = "EC2 instance type for the 2 app targets (t3.medium builds Next.js cleanly in ~2 min; use t3.micro when supplying container_image)."
  type        = string
  default     = "t3.medium"
}

variable "repo_url" {
  description = "Git repo URL built on EC2 when container_image is empty."
  type        = string
  default     = "https://github.com/richard15au/richmart-logistic.git"
}

variable "container_image" {
  description = "Optional pre-built Docker image (e.g. ghcr.io/richard15au/richmart-web:latest) for faster boot."
  type        = string
  default     = ""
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
