# SERO Machine Learning & AI Workflow

This document details the Machine Learning pipelines, reinforcement learning agents, and federated learning architectures integrated into the **Smart Emergency Response Optimizer (SERO)** platform.

---

## 1. Predictive Models & Feature Engineering

SERO operates three serialized scikit-learn estimators to support dispatcher decision-making and forecasting:

| Model Task | Target Objective | Core Algorithm | Serialized Filename |
|---|---|---|---|
| **Hotspot Risk Classifier** | Probability of high-risk zone incidents (0.0 to 1.0) | RandomForestClassifier | `hotspot_model.joblib` |
| **Call Demand Forecaster** | Expected calls volume in hourly segments | GradientBoostingRegressor | `demand_model.joblib` |
| **Hospital Load Predictor** | ER/ICU capacity overload risk classification | LogisticRegression | `hospital_load_model.joblib` |

### Core Feature Vector
All inference queries accept a 4-dimensional input vector:
1. `hour` (integer, `0-23`): Ingestion time hour segment.
2. `day_of_week` (integer, `0-6`): Day of the week index (Monday = 0).
3. `traffic_index` (float, `1.0-3.0`): Live congestion scale derived from city sensors.
4. `weather_code` (integer, `0-3`): Weather code mapping (`0` = Clear, `1` = Rain, `2` = Snow, `3` = Fog).

---

## 2. Automated Model Lifecycle & Registry

SERO incorporates an **Auto-Sync Inference Loop** that bypasses manual deployment overhead:
- When an inference function is triggered (e.g., `get_hotspot_prediction`), the loader check detects if the corresponding `.joblib` binary is present in `app/ml/models/`.
- If missing, the module automatically halts the transaction, triggers `train_and_persist_all_models()` to build and serialize models from synthetic training files, and then resumes the inference query.
- Custom models can be triggered for training via the `/api/predict/train` endpoint, which registers new versions inside the SQL `MLExperiment` schema for manual activation.

---

## 3. Reinforcement Learning Lab

The RL lab is implemented in `rl_service.py` to optimize vehicle relocation and dispatch heuristics.

### Formulation
- **State Space**: Consists of tuples containing active incident counts, available vehicle distributions, and hospital ER queue levels.
- **Action Space**: Selection indices mapping to fleet dispatch/relocation instructions.
- **Reward Function**: Optimizes matching policies based on configurable weights:
  $$\text{Reward} = - (W_{\text{time}} \times \text{travel\_time}) - (W_{\text{load}} \times \text{hospital\_load}) - (W_{\text{coverage}} \times \text{uncovered\_zones})$$

Dispatchers can tune these weights ($W_{\text{time}}$, $W_{\text{load}}$, $W_{\text{coverage}}$) on-the-fly from the dashboard to run custom training runs and benchmark DQN convergence.

---

## 4. Federated Learning Simulator

To support cross-city cooperation without compromising tenant data privacy, the `fl_service.py` simulates **Federated Averaging (FedAvg)**:
- Multi-tenant model weights are local to individual city partitions (e.g., NYC, London, Paris).
- A central server aggregates model parameters periodically using FedAvg:
  $$W_{\text{global}} = \sum_{c=1}^{C} \frac{N_c}{N} W_c$$
- This simulator returns training loss curves showing multi-party convergence logs back to the ML dashboard.
