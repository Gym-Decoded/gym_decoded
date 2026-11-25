alter table public.sharing_settings
  alter column share_weight set default true,
  alter column share_energy set default true,
  alter column share_macros set default true,
  alter column share_streak set default true;
