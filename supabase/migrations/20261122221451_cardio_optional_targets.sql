-- All cardio settings in a routine are optional: the timer length can also be chosen when the exercise starts.

alter table public.workout_exercises drop constraint workout_exercises_timer_duration;

comment on column public.workout_exercises.cardio_mode is
  'Cardio only: stopwatch counts up, timer counts down from target_duration_seconds (or a length chosen when starting).';
