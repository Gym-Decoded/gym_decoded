alter table status.checks
  drop constraint checks_component_check,
  add constraint checks_component_check
    check (component in ('web', 'store', 'dev', 'auth', 'catalog', 'diary', 'ai'));
