output "orders_queue_url" {
  description = "Set this as SQS_QUEUE_URL in AWS Amplify or EC2."
  value       = aws_sqs_queue.orders_queue.url
}

output "orders_queue_arn" {
  description = "ARN of the primary orders SQS queue."
  value       = aws_sqs_queue.orders_queue.arn
}

output "orders_dlq_arn" {
  description = "ARN of the dead-letter queue (receives messages after 3 failed retries)."
  value       = aws_sqs_queue.orders_dlq.arn
}

output "least_privilege_iam_policy" {
  description = "Attach this JSON policy to your Amplify or EC2 IAM Execution Role."
  value       = data.aws_iam_policy_document.sqs_least_privilege.json
}
