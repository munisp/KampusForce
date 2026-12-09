import { useId, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, Search } from "lucide-react";
import { POPULAR_GROUP, productCategoryPath, searchProductCategories } from "@contracts/productCategories";

/**
 * Searchable category picker (ARIA combobox). Type to search the full list; with nothing typed it
 * shows the popular categories. Arrow keys move, Enter picks, Escape closes.
 */
export function CategoryPicker({ id, value, onChange }: { id?: string; value: string; onChange: (id: string) => void }) {
  const autoId = useId();
  const inputId = id ?? `category-${autoId}`;
  const listId = `${inputId}-list`;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLUListElement>(null);

  const results = useMemo(() => searchProductCategories(query, 60), [query]);
  const showing = open ? query : productCategoryPath(value);

  const pick = (categoryId: string) => {
    onChange(categoryId);
    setOpen(false);
    setQuery("");
  };

  const move = (next: number) => {
    const clamped = Math.max(0, Math.min(results.length - 1, next));
    setActive(clamped);
    listRef.current?.querySelector<HTMLElement>(`[data-index="${clamped}"]`)?.scrollIntoView({ block: "nearest" });
  };

  return <div className={`category-picker ${open ? "open" : ""}`}>
    <Search size={16} aria-hidden="true" className="category-picker-icon" />
    <input
      id={inputId}
      role="combobox"
      aria-expanded={open}
      aria-controls={listId}
      aria-autocomplete="list"
      aria-activedescendant={open && results[active] ? `${listId}-${active}` : undefined}
      autoComplete="off"
      value={showing}
      placeholder={open ? "Search, e.g. phones, data, hostel, clothing" : undefined}
      onFocus={() => { setOpen(true); setQuery(""); setActive(0); }}
      onBlur={() => { setOpen(false); setQuery(""); }}
      onChange={(event) => { setQuery(event.target.value); setActive(0); setOpen(true); }}
      onKeyDown={(event) => {
        if (event.key === "ArrowDown") { event.preventDefault(); if (!open) setOpen(true); else move(active + 1); }
        else if (event.key === "ArrowUp") { event.preventDefault(); move(active - 1); }
        else if (event.key === "Enter" && open) { event.preventDefault(); if (results[active]) pick(results[active].id); }
        else if (event.key === "Escape" && open) { event.preventDefault(); setOpen(false); setQuery(""); }
      }}
    />
    <ChevronDown size={16} aria-hidden="true" className="category-picker-chevron" />
    {open && <ul className="category-picker-list" id={listId} role="listbox" ref={listRef}>
      {!query && <li className="category-picker-heading" role="presentation">{POPULAR_GROUP} · type to search {"1,800+"} more</li>}
      {results.length ? results.map((category, index) => <li
        key={category.id}
        id={`${listId}-${index}`}
        data-index={index}
        role="option"
        aria-selected={category.id === value}
        className={index === active ? "active" : ""}
        onMouseDown={(event) => event.preventDefault()}
        onMouseEnter={() => setActive(index)}
        onClick={() => pick(category.id)}
      >
        <span><strong>{category.label}</strong>{!category.popular && category.group && <small>{category.group.replaceAll(" > ", " › ")}</small>}</span>
        {category.id === value && <Check size={16} aria-hidden="true" />}
      </li>) : <li className="category-picker-empty" role="presentation">No category matches “{query}”. Try a shorter word, or pick Other.</li>}
    </ul>}
  </div>;
}
