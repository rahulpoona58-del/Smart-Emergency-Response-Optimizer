# SERO Machine Learning & AI Models Explanation

This document explains the mathematical foundations, features, and training details of the machine learning models integrated into the **Smart Emergency Response Optimizer (SERO)**.

---

## 1. Hotspot Risk Classifier (Random Forest)
- **Objective**: Predicts the probability of an incident occurring in a specific zone given the time, traffic conditions, and weather.
- **Algorithm**: `RandomForestClassifier` (configured with 50 estimators and a max depth of 6).
- **Features**: `[hour, day_of_week, traffic_index, weather_code]`.
- **Mathematical Explanation**: A Random Forest classifier is an ensemble of decision trees. Each tree is trained on a random bootstrap sample of the dataset. For a new input vector $x$, the forest calculates the output class probability $P(Y=1|x)$ as the average of the class probabilities predicted by each individual tree:

$$P(Y=1|x) = \frac{1}{T} \sum_{t=1}^{T} P_t(Y=1|x)$$

This ensemble averaging reduces model variance, preventing overfitting.

---

## 2. Demand Forecaster (Gradient Boosting)
- **Objective**: Forecasts call volume in hourly segments.
- **Algorithm**: `GradientBoostingRegressor` (configured with 40 estimators and a max depth of 4).
- **Features**: `[hour, day_of_week, traffic_index, weather_code]`.
- **Mathematical Explanation**: Gradient Boosting builds regressors sequentially. Each tree $h_m(x)$ is trained to predict the residual errors (pseudo-residuals) of the preceding ensemble $F_{m-1}(x)$:

$$F_m(x) = F_{m-1}(x) + \gamma_m h_m(x)$$

where $\gamma_m$ is the step size (learning rate) determined by minimizing the loss function. This iterative error correction optimizes regression performance for continuous call metrics.

---

## 3. Deep Q-Network (DQN) Reinforcement Learning

```mermaid
graph LR
    State[State: Fleet coordinates, active incidents, hospital load] -->|Action Selection| DQN[DQN Agent]
    DQN -->|Dispatch / Relocate| Env[Smart City Environment]
    Env -->|Reward Update| State
```

- **State Space $S$**: Includes vehicle locations, battery levels, incident categories, and hospital queue sizes.
- **Action Space $A$**: Dispatch or relocation assignments for the vehicle fleet.
- **Reward Function**: Designed to minimize response latency and balance hospital ER workloads:

$$R(s, a) = - (W_{\text{time}} \times T_{\text{travel}}) - (W_{\text{load}} \times L_{\text{hospital}})$$

- **Q-Value Update**:
  $$Q(s, a) \leftarrow Q(s, a) + \alpha \left[ R(s, a) + \beta \max_{a'} Q(s', a') - Q(s, a) \right]$$
  where $\alpha$ is the learning rate, and $\beta$ is the discount factor.

---

## 4. Federated Learning Simulator
- **Objective**: Train predictive models collaboratively across cities without centralizing data.
- **Algorithm**: Federated Averaging (`FedAvg`).
- **Mathematical Explanation**: Each city tenant trains a model locally on its dataset. At the end of a training round, local weights $W_c$ are sent to the central coordinator, which calculates the global model weights $W_{\text{global}}$ as a weighted average:

$$W_{\text{global}} = \sum_{c=1}^{C} \frac{N_c}{N} W_c$$

where $N_c$ is the number of local data samples for city $c$, and $N$ is the total samples across all cities. The global weights are then sent back to the local nodes to start the next round of training.
