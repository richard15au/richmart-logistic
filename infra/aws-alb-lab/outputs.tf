output "alb_dns_name" {
  description = "Public DNS name of the AWS Application Load Balancer."
  value       = aws_lb.main.dns_name
}

output "alb_health_url" {
  description = "Health check URL for round-robin and failover testing."
  value       = "http://${aws_lb.main.dns_name}/api/health"
}

output "elasticache_valkey_endpoint" {
  description = "Private Amazon ElastiCache (Valkey) endpoint shared by both EC2 targets."
  value       = "${aws_elasticache_replication_group.valkey.primary_endpoint_address}:6379"
}

output "ec2_instance_ids" {
  description = "IDs of richmart-node-1 and richmart-node-2 for failover testing."
  value       = aws_instance.web_node[*].id
}
