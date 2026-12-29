variable "aws_region" {
  description = "AWS region for the SQS queues."
  type        = string
  default     = "ap-southeast-2"
}

variable "project_name" {
  description = "Resource name prefix."
  type        = string
  default     = "richmart"
}
