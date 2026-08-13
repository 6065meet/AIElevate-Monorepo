# Metrics

## Current metrics

- Requests / sec (all statuses): Global request throughput across all response statuses.
- In-flight requests: Current number of concurrent requests, useful to detect saturation or backlog buildup.
- Error rate (all-traffic baseline): Percentage of `4xx` and `5xx` over all traffic.

- Top requests by route/method/status (req/sec, all statuses): Per-endpoint live traffic distribution.
- Top requests by route/method/status (count in 5m, all statuses): Per-endpoint request volume over a fixed window.
- All HTTP traffic by route/method/status: Full traffic view across all statuses.
- Top 4xx by method/route: Client-error hotspots by endpoint.
- Top 5xx by method/route: Server-error hotspots by endpoint.

- Top routes by average latency (all statuses): Slow endpoints by mean duration.
- Top routes by p95 latency (all statuses): Tail-latency hotspots by endpoint.
- Slow requests > 1s (%) by route (all statuses): Share of requests above 1 second by endpoint, useful to estimate user impact.
- Latency heatmap (all statuses): Bucketed latency distribution over time.

- Heap pressure (used/total %): Heap utilization ratio with warning/critical thresholds.
- Process memory footprint (RSS/system): Process RSS, host total memory, and remaining system headroom.
- GC pressure signals: GC events/sec, average GC pause (ms/event), and GC time/sec with fallback-to-zero behavior when GC default metrics are unavailable.
- Process CPU usage ratio: Process CPU load trend between scrapes.
- App uptime: Current time since process start (duration stat).

