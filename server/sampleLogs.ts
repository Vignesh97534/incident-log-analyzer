import type { SampleIncident } from '../src/types/incident.ts';

/**
 * Three realistic server incident logs for testing the preprocessing pipeline
 * and Gemini root-cause analysis. Each log includes realistic noisy INFO lines
 * and repeated error bursts so backend deduplication and token savings are clear.
 */
export const SAMPLE_INCIDENTS: SampleIncident[] = [
  {
    id: 'db-pool-exhaustion',
    name: 'Database Connection Pool Exhaustion',
    shortLabel: 'DB Pool Exhaustion',
    description:
      'Checkout service exhausts PostgreSQL connection slots due to leaked/long-running transactions, causing HTTP 503 timeouts.',
    logs: `2026-12-11T09:12:01.104Z INFO [checkout-api] pod=checkout-7f9b8c-x11a Health check OK (activeConnections=12/25)
2026-12-11T09:12:04.210Z INFO [checkout-api] pod=checkout-7f9b8c-x11b Health check OK (activeConnections=14/25)
2026-12-11T09:12:07.332Z INFO [checkout-api] pod=checkout-7f9b8c-x11c Health check OK (activeConnections=15/25)
2026-12-11T09:12:18.220Z WARN [checkout-api] HikariPool-1 - Connection pool utilization at 88% (22/25 active, 3 waiting) req-88101
2026-12-11T09:12:20.415Z WARN [checkout-api] HikariPool-1 - Connection pool utilization at 92% (23/25 active, 5 waiting) req-88102
2026-12-11T09:12:22.104Z WARN [checkout-api] HikariPool-1 - Connection pool utilization at 92% (23/25 active, 6 waiting) req-88103
2026-12-11T09:12:24.519Z WARN [checkout-api] HikariPool-1 - Connection pool utilization at 96% (24/25 active, 9 waiting) req-88104
2026-12-11T09:12:29.882Z WARN [checkout-api] Long-running transaction detected on tx-44102 (held for 18420ms) in OrderPaymentService.finalizeOrder
2026-12-11T09:12:30.440Z WARN [checkout-api] Long-running transaction detected on tx-44105 (held for 18790ms) in OrderPaymentService.finalizeOrder
2026-12-11T09:12:31.014Z WARN [checkout-api] Long-running transaction detected on tx-44109 (held for 19110ms) in OrderPaymentService.finalizeOrder
2026-12-11T09:12:32.301Z WARN [checkout-api] External HTTP call to FraudCheckClient inside DB transaction took 25900ms req-88108
2026-12-11T09:12:33.119Z WARN [checkout-api] External HTTP call to FraudCheckClient inside DB transaction took 26500ms req-88110
2026-12-11T09:12:34.002Z WARN [checkout-api] External HTTP call to FraudCheckClient inside DB transaction took 27140ms req-88111
2026-12-11T09:12:35.402Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30002ms. req-88112 trace-9a1102
2026-12-11T09:12:35.811Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30005ms. req-88115 trace-9a1105
2026-12-11T09:12:36.120Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30001ms. req-88118 trace-9a1109
2026-12-11T09:12:36.492Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30004ms. req-88121 trace-9a1114
2026-12-11T09:12:36.905Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30003ms. req-88124 trace-9a1118
2026-12-11T09:12:37.331Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30001ms. req-88127 trace-9a1122
2026-12-11T09:12:37.710Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30007ms. req-88128 trace-9a1125
2026-12-11T09:12:37.988Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30002ms. req-88129 trace-9a1128
2026-12-11T09:12:38.019Z FATAL [postgres-primary] FATAL: remaining connection slots are reserved for non-replication superuser connections (max_connections=100)
2026-12-11T09:12:38.210Z FATAL [postgres-primary] FATAL: remaining connection slots are reserved for non-replication superuser connections (max_connections=100)
2026-12-11T09:12:38.442Z FATAL [postgres-primary] FATAL: remaining connection slots are reserved for non-replication superuser connections (max_connections=100)
2026-12-11T09:12:38.790Z FATAL [postgres-primary] FATAL: remaining connection slots are reserved for non-replication superuser connections (max_connections=100)
2026-12-11T09:12:39.105Z ERROR [api-gateway] Upstream 503 Service Unavailable for POST /api/v2/checkout from 10.24.12.8:8080 req-88130
2026-12-11T09:12:39.512Z ERROR [api-gateway] Upstream 503 Service Unavailable for POST /api/v2/checkout from 10.24.12.9:8080 req-88132
2026-12-11T09:12:40.004Z ERROR [api-gateway] Upstream 503 Service Unavailable for POST /api/v2/checkout from 10.24.12.8:8080 req-88135
2026-12-11T09:12:40.440Z ERROR [api-gateway] Upstream 503 Service Unavailable for POST /api/v2/checkout from 10.24.12.11:8080 req-88139
2026-12-11T09:12:40.890Z ERROR [api-gateway] Upstream 503 Service Unavailable for POST /api/v2/checkout from 10.24.12.12:8080 req-88140
2026-12-11T09:12:41.112Z ERROR [checkout-api] java.sql.SQLTransientConnectionException: HikariPool-1 - Connection is not available, request timed out after 30001ms.
  at com.zaxxer.hikari.pool.HikariPool.createTimeoutException(HikariPool.java:696)
  at com.zaxxer.hikari.pool.HikariPool.getConnection(HikariPool.java:197)
2026-12-11T09:12:42.201Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30006ms. req-88144 trace-9a1141
2026-12-11T09:12:43.008Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30002ms. req-88149 trace-9a1145
2026-12-11T09:12:44.502Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30004ms. req-88152 trace-9a1149
2026-12-11T09:12:45.900Z ERROR [checkout-api] HikariPool-1 - Connection is not available, request timed out after 30009ms. req-88155 trace-9a1154
2026-12-11T09:13:15.320Z WARN [k8s-probe] Readiness probe failed for pod checkout-7f9b8c-x11a: connection pool exhausted
2026-12-11T09:13:20.410Z WARN [k8s-probe] Readiness probe failed for pod checkout-7f9b8c-x11b: connection pool exhausted
2026-12-11T09:13:45.800Z INFO [checkout-api] Rolling restart triggered for idle transaction cleanup
2026-12-11T09:14:12.410Z RESOLVED [checkout-api] HikariPool-1 connection pool stabilized (8/25 active, 0 waiting) - service HEALTHY AGAIN`,
  },
  {
    id: 'slow-queries-deploy',
    name: 'Slow Database Queries After Deployment',
    shortLabel: 'Slow Queries Post-Deploy',
    description:
      'Release v2.14.0 adds an unindexed sort/filter query on a large orders table, spiking DB CPU and worker latency.',
    logs: `2026-12-11T14:00:05.002Z INFO [deploy-controller] Deployment orders-service updated to release v2.14.0 (commit 8f31c9a)
2026-12-11T14:01:12.118Z INFO [orders-service] Pod orders-v214-4412a started and serving traffic on port 8080
2026-12-11T14:01:15.220Z INFO [orders-service] Pod orders-v214-4412b started and serving traffic on port 8080
2026-12-11T14:02:04.310Z WARN [orders-db] Slow query warning: duration 1840ms SQL="SELECT * FROM orders WHERE merchant_id = 4812 AND status = 'PENDING' ORDER BY created_at DESC LIMIT 50"
2026-12-11T14:02:06.112Z WARN [orders-db] Slow query warning: duration 1950ms SQL="SELECT * FROM orders WHERE merchant_id = 3301 AND status = 'PENDING' ORDER BY created_at DESC LIMIT 50"
2026-12-11T14:02:09.774Z WARN [orders-db] Slow query warning: duration 2190ms SQL="SELECT * FROM orders WHERE merchant_id = 9104 AND status = 'PENDING' ORDER BY created_at DESC LIMIT 50"
2026-12-11T14:02:11.402Z WARN [orders-db] Slow query warning: duration 2310ms SQL="SELECT * FROM orders WHERE merchant_id = 5509 AND status = 'PENDING' ORDER BY created_at DESC LIMIT 50"
2026-12-11T14:02:14.205Z WARN [orders-db] Slow query warning: duration 2450ms SQL="SELECT * FROM orders WHERE merchant_id = 1120 AND status = 'PENDING' ORDER BY created_at DESC LIMIT 50"
2026-12-11T14:02:17.882Z WARN [orders-db] Slow query warning: duration 2740ms SQL="SELECT * FROM orders WHERE merchant_id = 6214 AND status = 'PENDING' ORDER BY created_at DESC LIMIT 50"
2026-12-11T14:02:19.612Z WARN [orders-db] Slow query warning: duration 2980ms SQL="SELECT * FROM orders WHERE merchant_id = 7731 AND status = 'PENDING' ORDER BY created_at DESC LIMIT 50"
2026-12-11T14:02:25.008Z WARN [orders-db] PostgreSQL EXPLAIN alert: Seq Scan on orders (cost=0.00..492810.40 rows=14200000) - missing composite index on (merchant_id, status, created_at)
2026-12-11T14:02:27.514Z WARN [orders-db] PostgreSQL EXPLAIN alert: Seq Scan on orders (cost=0.00..492810.40 rows=14200000) - missing composite index on (merchant_id, status, created_at)
2026-12-11T14:02:31.441Z WARN [orders-service] Thread pool worker queue depth HIGH LATENCY (queued=48, p99=3420ms) req-31002
2026-12-11T14:02:33.102Z WARN [orders-service] Thread pool worker queue depth HIGH LATENCY (queued=55, p99=3780ms) req-31005
2026-12-11T14:02:35.890Z WARN [orders-service] Thread pool worker queue depth HIGH LATENCY (queued=64, p99=4110ms) req-31009
2026-12-11T14:02:42.115Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31015
2026-12-11T14:02:43.004Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31019
2026-12-11T14:02:43.770Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31021
2026-12-11T14:02:44.518Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31024
2026-12-11T14:02:45.109Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31027
2026-12-11T14:02:45.902Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31029
2026-12-11T14:02:46.440Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31031
2026-12-11T14:02:47.110Z ERROR [orders-service] Query execution timeout after 5000ms for GET /api/orders/recent req-31033
2026-12-11T14:02:48.409Z ERROR [orders-db] CPU utilization at 99% on db-orders-replica-01 (IOPS saturated by sequential table scans)
2026-12-11T14:02:49.012Z ERROR [orders-db] CPU utilization at 99% on db-orders-replica-01 (IOPS saturated by sequential table scans)
2026-12-11T14:02:50.112Z ERROR [api-gateway] 504 Gateway Timeout on GET /api/orders/recent latency=5012ms req-31040
2026-12-11T14:02:50.880Z ERROR [api-gateway] 504 Gateway Timeout on GET /api/orders/recent latency=5014ms req-31042
2026-12-11T14:02:51.664Z ERROR [api-gateway] 504 Gateway Timeout on GET /api/orders/recent latency=5009ms req-31044
2026-12-11T14:02:52.104Z ERROR [api-gateway] 504 Gateway Timeout on GET /api/orders/recent latency=5011ms req-31046
2026-12-11T14:02:52.899Z ERROR [api-gateway] 504 Gateway Timeout on GET /api/orders/recent latency=5015ms req-31048
2026-12-11T14:03:40.200Z INFO [deploy-controller] Initiating rollback of orders-service from v2.14.0 to v2.13.9
2026-12-11T14:04:15.780Z RESOLVED [orders-service] Rollback to v2.13.9 complete; query p99 latency RECOVERED to 42ms and DB CPU dropped to 24%`,
  },
  {
    id: 'network-interruption',
    name: 'Network Connectivity Interruption',
    shortLabel: 'Network Interruption',
    description:
      'Inter-AZ packet loss and upstream DNS/TLS handshake drops cause service-to-service ETIMEDOUT failures and circuit breaker trips.',
    logs: `2026-12-11T18:40:02.114Z INFO [edge-proxy] Envoy cluster auth-internal-svc endpoints healthy (6/6)
2026-12-11T18:40:08.300Z INFO [edge-proxy] Envoy cluster auth-internal-svc endpoints healthy (6/6)
2026-12-11T18:40:19.440Z WARN [edge-proxy] Upstream TCP keepalive missed for 10.42.8.19:443 (az=us-east-1c) retry=1
2026-12-11T18:40:20.102Z WARN [edge-proxy] Upstream TCP keepalive missed for 10.42.8.21:443 (az=us-east-1c) retry=1
2026-12-11T18:40:21.009Z WARN [edge-proxy] Upstream TCP keepalive missed for 10.42.8.24:443 (az=us-east-1c) retry=1
2026-12-11T18:40:24.331Z ERROR [billing-worker] ETIMEDOUT connecting to 10.42.8.19:443 (auth-internal.svc.cluster.local) after 3000ms req-71001
2026-12-11T18:40:24.890Z ERROR [billing-worker] ETIMEDOUT connecting to 10.42.8.21:443 (auth-internal.svc.cluster.local) after 3000ms req-71002
2026-12-11T18:40:25.108Z ERROR [billing-worker] ETIMEDOUT connecting to 10.42.8.19:443 (auth-internal.svc.cluster.local) after 3000ms req-71004
2026-12-11T18:40:25.512Z ERROR [billing-worker] ETIMEDOUT connecting to 10.42.8.24:443 (auth-internal.svc.cluster.local) after 3000ms req-71006
2026-12-11T18:40:25.884Z ERROR [billing-worker] ETIMEDOUT connecting to 10.42.8.24:443 (auth-internal.svc.cluster.local) after 3000ms req-71008
2026-12-11T18:40:26.402Z ERROR [billing-worker] ETIMEDOUT connecting to 10.42.8.19:443 (auth-internal.svc.cluster.local) after 3000ms req-71011
2026-12-11T18:40:26.901Z ERROR [billing-worker] ETIMEDOUT connecting to 10.42.8.19:443 (auth-internal.svc.cluster.local) after 3000ms req-71012
2026-12-11T18:40:27.119Z ERROR [edge-proxy] ECONNRESET during TLS handshake with 10.42.8.19:443 (socket hang up) req-71014
2026-12-11T18:40:27.510Z ERROR [edge-proxy] ECONNRESET during TLS handshake with 10.42.8.21:443 (socket hang up) req-71015
2026-12-11T18:40:27.905Z ERROR [edge-proxy] ECONNRESET during TLS handshake with 10.42.8.24:443 (socket hang up) req-71017
2026-12-11T18:40:28.110Z ERROR [edge-proxy] ECONNRESET during TLS handshake with 10.42.8.19:443 (socket hang up) req-71018
2026-12-11T18:40:28.441Z ERROR [edge-proxy] ECONNRESET during TLS handshake with 10.42.8.19:443 (socket hang up) req-71020
2026-12-11T18:40:29.330Z ERROR [dns-resolver] CoreDNS lookup failed for auth-internal.svc.cluster.local: i/o timeout to 10.96.0.10:53
2026-12-11T18:40:29.780Z ERROR [dns-resolver] CoreDNS lookup failed for auth-internal.svc.cluster.local: i/o timeout to 10.96.0.10:53
2026-12-11T18:40:30.014Z ERROR [dns-resolver] CoreDNS lookup failed for auth-internal.svc.cluster.local: i/o timeout to 10.96.0.10:53
2026-12-11T18:40:30.490Z ERROR [dns-resolver] CoreDNS lookup failed for auth-internal.svc.cluster.local: i/o timeout to 10.96.0.10:53
2026-12-11T18:40:31.500Z CRITICAL [billing-worker] Circuit breaker OPEN for dependency auth-internal-svc (failureRate=92%, threshold=50%)
2026-12-11T18:40:33.112Z ERROR [api-gateway] 502 Bad Gateway returned to client due to open circuit auth-internal-svc req-71025
2026-12-11T18:40:33.650Z ERROR [api-gateway] 502 Bad Gateway returned to client due to open circuit auth-internal-svc req-71026
2026-12-11T18:40:34.210Z ERROR [api-gateway] 502 Bad Gateway returned to client due to open circuit auth-internal-svc req-71028
2026-12-11T18:40:34.900Z ERROR [api-gateway] 502 Bad Gateway returned to client due to open circuit auth-internal-svc req-71030
2026-12-11T18:41:05.000Z WARN [net-monitor] Packet loss 38.4% detected on VPC NAT/cross-AZ link us-east-1a <-> us-east-1c
2026-12-11T18:42:10.400Z WARN [billing-worker] Circuit breaker HALF_OPEN probing auth-internal-svc endpoint 10.42.4.11:443 (az=us-east-1a)
2026-12-11T18:42:40.912Z RESOLVED [billing-worker] Traffic shifted out of us-east-1c; circuit breaker CIRCUIT_CLOSED and connectivity RESTORED (0% packet loss)`,
  },
];
