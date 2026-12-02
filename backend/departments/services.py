def deactivation_blocker(department):
    """Return a message explaining why the department cannot be deactivated, or None."""
    count = department.employees.filter(user__is_active=True).count()
    if count:
        return (
            f"This department still has {count} active employee(s). "
            "Move them to another department before deactivating it."
        )
    return None