alter table public.rentals
  add column if not exists is_validated boolean not null default false;

comment on column public.rentals.is_validated is
  'Location terminée et montants figés — plus besoin de la rechecker.';
