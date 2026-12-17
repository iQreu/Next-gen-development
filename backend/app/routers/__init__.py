"""HTTP layer: one module per group of endpoints, all mounted under `/api` in `app.main`.

Routers only translate between HTTP and the services; the logic lives in `app.services`.
"""
