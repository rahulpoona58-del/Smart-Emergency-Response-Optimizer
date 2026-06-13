# Changelog

All notable changes to the **Smart Emergency Response Optimizer (SERO)** project will be documented in this file.

---

## [1.0.0] - 2026-06-13
### Added
- **Core Engine**: Implemented `CityGridRouter` supporting A* and Dijkstra pathfinding with live obstacle avoidance.
- **Explainable AI (XAI)**: Created dispatch scoring algorithms that explain recommendations to users.
- **SaaS Infrastructure**: Implemented multi-tenant database models, user session managers, Stripe billing services, and organization onboarding APIs.
- **ML / AI Experimentation**: Added Random Forest hotspot classifiers, Gradient Boosting demand regressors, DQN Reinforcement Learning environments, and Federated Learning parameter aggregation models.
- **Digital Twin Simulation**: Added background tick simulators that update vehicle telemetry and broadcast coordinates to clients.
- **Mobile-First Client**: Next.js client with responsive layouts, PWA manifest cache scripts, offline action syncing queues, and QR-based patient handoffs.
- **DevOps**: Docker, Docker Compose local stacks, and Kubernetes manifests (Deployments, ClusterIP, HPA, Nginx Ingress).
- **Automation**: Created `start.bat` local development launcher and `deploy.sh` Kubernetes deployment helper.
- **Testing**: Added pytest units validating authentication, pathfinding, and machine learning pipelines.
- **Academic Suite**: Formulated design guides, IEEE research papers, and technical whitepapers under the `/docs` folder.
