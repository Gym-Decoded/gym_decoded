-- An exact match for a common food should use its portion rather than a brand's package.
create or replace function public.search_foods(
  p_query text,
  p_kind public.food_kind default null,
  p_limit integer default 20,
  p_offset integer default 0
)
returns setof public.foods
language sql
stable
security invoker
set search_path = ''
as $$
  with q as (
    select private.normalize_search(trim(coalesce(p_query, ''))) as term
  ),
  words as (
    select array_agg(replace(replace(replace(w, '\', '\\'), '%', '\%'), '_', '\_')) as list
    from q, unnest(regexp_split_to_array(q.term, '\s+')) as w
    where w <> ''
  )
  select f.*
  from public.foods f, q, words
  where char_length(q.term) >= 2
    and char_length(q.term) <= 100
    and f.retired_at is null
    and (p_kind is null or f.kind = p_kind)
    and f.search_text like '%' || words.list[1] || '%'
    and not exists (
      select 1 from unnest(words.list[1:8]) as w where f.search_text not like '%' || w || '%'
    )
  order by
    (f.owner_id is not null) desc,
    (private.normalize_search(f.name) = q.term) desc,
    (private.normalize_search(f.name) = q.term and f.source = 'system' and f.categories @> array['běžné potraviny']) desc,
    (f.search_text like q.term || '%') desc,
    extensions.word_similarity(q.term, f.search_text) desc,
    f.popularity desc,
    f.id
  limit least(greatest(coalesce(p_limit, 20), 1), 50)
  offset least(greatest(coalesce(p_offset, 0), 0), 500)
$$;
