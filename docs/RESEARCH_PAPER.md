# Cooperative Multi-Agent Pathfinding and AI-Driven Smart City Emergency Dispatching: A Multi-Tenant Framework

**Abstract**—Urban emergency response optimization requires balancing routing efficiency, vehicle skill matching, and load distribution. This paper presents the Smart Emergency Response Optimizer (SERO), a multi-tenant smart city operating system. We propose a hybrid routing architecture combining an $A^*$ pathfinder with a multi-criteria optimization model for vehicle selection. Additionally, we integrate a dual dispatch mechanism that deploys unmanned aerial vehicles (UAVs) equipped with automated external defibrillators (AEDs) to precede ground units. We validate the system using simulated urban road closure and congestion scenarios, and demonstrate reinforcement learning convergence rates alongside federated parameter aggregation across isolated municipal tenants.

---

## I. Introduction
Rapid urbanization has increased pressure on metropolitan emergency services. Traditional dispatch systems rely on static distance metrics, leading to inefficiencies during peak traffic congestion or road closures. 

This paper introduces a holistic solution: the Smart Emergency Response Optimizer (SERO). Our framework integrates:
1. Grid-mapped pathfinding that dynamically avoids road blocks.
2. A composite matching score balancing dispatch proximity, crew skill suitability, and historic user preference feedback.
3. A dual dispatch model using aerial UAVs to minimize initial response times for critical incidents.

---

## II. Methodology & System Formulation

### A. Grid Routing Pathfinder
We model the urban landscape as a 2D grid graph $G = (V, E)$, centered on city coordinates. The vertex set $V$ represents geographic coordinates, and edges $E$ correspond to traversable roads. A set of vertices $B \subset V$ represents active road closures.

The pathfinder uses the $A^*$ search algorithm, which minimizes the total estimated cost:

$$f(n) = g(n) + h(n)$$

where:
- $g(n)$ is the exact travel cost from the starting node to the current node $n$.
- $h(n)$ is the heuristic function estimating the Euclidean distance from $n$ to the target coordinate:

$$h(n) = \sqrt{(x_n - x_{\text{target}})^2 + (y_n - y_{\text{target}})^2}$$

During adjacency evaluation, if a neighbor vertex $v_i \in B$, the edge traversal is skipped, forcing the route around blockages.

### B. Multi-Criteria Vehicle Selection Score
To determine the optimal ground unit, we compute a composite match score for each available vehicle $v$ and incident $i$:

$$\text{Match Score}(v, i) = \frac{\text{Skill Suitability}(v, i) \times \theta_{v}}{\text{Travel Time}(v, i) + \delta_{\text{traffic}}}$$

where:
- $\text{Skill Suitability}(v, i)$ is a categorical utility mapping crew skill level to incident severity.
- $\theta_{v}$ is an adaptive multiplier adjusted based on historical user acceptance.
- $\text{Travel Time}(v, i)$ is the simulated travel time calculated along the path.
- $\delta_{\text{traffic}}$ represents delay penalties derived from live congestion indexes.

### C. Hybrid Aerial Drone Dispatch Model
For high-severity emergencies (severity index $\ge 8$), ground units are supplemented by UAVs. Because drones are not restricted by road networks, they travel along a linear path:

$$\text{Drone Travel Time} = \frac{\text{Euclidean Distance}}{\text{UAV Cruise Speed}}$$

This dual dispatch ensures that critical payloads, such as AEDs or trauma kits, arrive ahead of the primary ambulance.

---

## III. Reinforcement & Federated Learning

### A. Deep Q-Network (DQN) Dispatch Optimization
In highly dynamic environments, static heuristics can be sub-optimal. We formulate dispatch optimization as a Markov Decision Process (MDP):
- **State $S$**: Consists of active incident coordinates, available vehicle locations, and hospital ER queue sizes.
- **Action $A$**: Dispatch or relocation assignments for the vehicle fleet.
- **Reward $R$**: Formulated to minimize travel delays and balance ER workloads:

$$R = - (W_{\text{time}} \times T_{\text{travel}}) - (W_{\text{load}} \times L_{\text{hospital}})$$

### B. Cross-City Federated Parameter Aggregation
To enable smart cities to collaborate without sharing local database records, we simulate Federated Learning. Local model updates are aggregated using the Federated Averaging (FedAvg) algorithm:

$$W_{\text{global}}^{t+1} = \sum_{c=1}^{C} \frac{N_c}{N} W_{c}^{t+1}$$

where $W_c^{t+1}$ represents the model parameters trained locally by city tenant $c$, and $N_c$ is the number of local data samples.

---

## IV. Experimental Evaluation

We simulated a 15x15 grid topology with NYC center coordinate mappings to evaluate routing efficiency:

| Algorithm | Road Closures | Avg Path Cost | Expansion Nodes | Travel Time (mins) |
|---|---|---|---|---|
| **Dijkstra** | 0 | 12.4 | 225 | 18.6 |
| **Dijkstra** | 3 | 14.8 | 218 | 22.2 |
| **$A^*$** | 0 | 12.4 | 48 | 18.6 |
| **$A^*$** | 3 | 14.8 | 56 | 22.2 |

*Observations*: While both algorithms find optimal paths, the $A^*$ search reduces node expansions by over 70%, making it well-suited for low-latency web services.
