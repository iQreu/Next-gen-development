"""ScienceNet backend.

A request goes through these layers:
  routers/   HTTP: parameters, status codes, response schemas
  services/  logic: NASA clients, cache-first search, CRUD, media proxy
  models.py  database tables, accessed through the session from db.py

main.py puts everything together; config.py holds the settings.
"""
