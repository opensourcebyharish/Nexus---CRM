from sqlalchemy.orm import Session
from app.models.user import Role, Permission

ROLE_DEFINITIONS = {
    "Super Admin": {
        "description": "Full platform and organization control",
        "permissions": [
            "org:manage", "users:manage", "roles:manage",
            "leads:read", "leads:write", "leads:delete",
            "customers:read", "customers:write", "customers:delete",
            "deals:read", "deals:write", "deals:delete",
            "tasks:read", "tasks:write", "tasks:delete",
            "analytics:read", "ai:use", "settings:manage", "audit:read",
        ],
    },
    "Admin": {
        "description": "Organization administrator",
        "permissions": [
            "users:manage",
            "leads:read", "leads:write", "leads:delete",
            "customers:read", "customers:write", "customers:delete",
            "deals:read", "deals:write", "deals:delete",
            "tasks:read", "tasks:write", "tasks:delete",
            "analytics:read", "ai:use", "settings:manage", "audit:read",
        ],
    },
    "Sales Manager": {
        "description": "Manages team pipeline, leads, and forecasts",
        "permissions": [
            "leads:read", "leads:write", "leads:delete",
            "customers:read", "customers:write",
            "deals:read", "deals:write", "deals:delete",
            "tasks:read", "tasks:write", "tasks:delete",
            "analytics:read", "ai:use",
        ],
    },
    "Sales Representative": {
        "description": "Manages assigned leads, customers, deals, and tasks",
        "permissions": [
            "leads:read", "leads:write",
            "customers:read", "customers:write",
            "deals:read", "deals:write",
            "tasks:read", "tasks:write",
            "analytics:read", "ai:use",
        ],
    },
}


def ensure_roles_and_permissions(db: Session) -> dict[str, Role]:
    perm_map: dict[str, Permission] = {
        p.code: p for p in db.query(Permission).all()
    }
    all_codes = {code for cfg in ROLE_DEFINITIONS.values() for code in cfg["permissions"]}
    for code in sorted(all_codes):
        if code not in perm_map:
            perm = Permission(code=code, description=f"Permission: {code}")
            db.add(perm)
            db.flush()
            perm_map[code] = perm

    roles_map: dict[str, Role] = {
        r.name: r for r in db.query(Role).all()
    }
    for role_name, cfg in ROLE_DEFINITIONS.items():
        role = roles_map.get(role_name)
        if not role:
            role = Role(name=role_name, description=cfg["description"])
            db.add(role)
            db.flush()
            roles_map[role_name] = role
        role.permissions = [perm_map[c] for c in cfg["permissions"]]

    db.commit()
    return roles_map
