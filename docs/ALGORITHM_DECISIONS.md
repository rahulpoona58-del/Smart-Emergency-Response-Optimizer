# SERO Algorithm Design Decisions & Trade-offs

This document details the algorithmic trade-offs, complexity analyses, and design decisions of the **Smart Emergency Response Optimizer (SERO)**.

---

## 1. Pathfinder Algorithm: $A^*$ vs. Dijkstra vs. Contraction Hierarchies

### Comparison Grid

| Metric | Dijkstra | $A^*$ Pathfinder | Contraction Hierarchies (CH) |
|---|---|---|---|
| **Time Complexity** | $O((V + E) \log V)$ | $O((V + E) \log V)$ | $O(d \log V)$ (where $d \ll V$) |
| **Search Space** | Large (explores all directions) | Medium (directed towards goal) | Small (pre-computed shortcuts) |
| **Pre-computation** | None | None | Extensive (slow to update) |
| **Dynamic Obstacles**| Excellent (no pre-computation) | Excellent (no pre-computation) | Poor (requires rebuilding shortcuts) |

### Decision Rationale
We selected the **$A^*$ pathfinder** for ground ambulance routing. 
- While Contraction Hierarchies are faster for static maps, they are poorly suited for dynamic smart cities where road closures or traffic congestion indexes change frequently. 
- $A^*$ provides optimal routing without pre-computation overhead, allowing it to detour around new road blocks in real-time.

---

## 2. Vehicle Dispatch Selection: Composite Match Score vs. Distance-Only

### Design Comparison
- **Distance-Only**: Dispatches the closest vehicle based on coordinate distance.
- **Composite Match Score**: Evaluates travel time, crew skill suitability (BLS vs ALS), and historical user feedback (acceptance/rejection).

### Decision Rationale
Distance-only routing is sub-optimal for critical emergencies: dispatching a nearby basic life support (BLS) unit to a severe cardiac event can lead to poorer patient outcomes if an advanced life support (ALS) unit is slightly further away. The **Composite Match Score** balances response speed with care quality, while caching historical multipliers ensures that calculations complete in $O(1)$ time.

---

## 3. Rate Limiting: Token-Bucket vs. Sliding Window Log

### Design Comparison
- **Sliding Window Log**: Stores timestamps for every request in a sorted set. While highly accurate, memory usage scales linearly with request volume.
- **Token-Bucket**: Tracks available tokens as a integer counter. Memory usage remains constant ($O(1)$) regardless of request volume.

### Decision Rationale
We selected the **Token-Bucket** algorithm for API gateway rate limiting. It provides protection against brute-force and DDoS attacks with constant memory usage, which is essential for high-throughput smart city platforms.
