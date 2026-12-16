"use client";

import React from "react";

export type ChoiceOption = {
  id: string;
  label: string;
  description?: string;
  price?: number;
  turnaroundDays?: number;
};

interface ChoicePollProps {
  options: ChoiceOption[];
  selected: string | string[];
  onChange: (selected: any) => void;
  multiple?: boolean;
  className?: string;
}

export function ChoicePoll({
  options,
  selected,
  onChange,
  multiple = false,
  className = "",
}: ChoicePollProps) {
  const isSelected = (id: string) => {
    if (multiple && Array.isArray(selected)) {
      return selected.includes(id);
    }
    return selected === id;
  };

  const handleSelect = (id: string) => {
    if (multiple) {
      const current = Array.isArray(selected) ? [...selected] : [];
      if (current.includes(id)) {
        onChange(current.filter((item) => item !== id));
      } else {
        onChange([...current, id]);
      }
    } else {
      onChange(id);
    }
  };

  return (
    <div className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${className}`}>
      {options.map((option) => {
        const active = isSelected(option.id);
        return (
          <button
            key={option.id}
            type="button"
            onClick={() => handleSelect(option.id)}
            className={[
              "flex flex-col items-start rounded-lg border p-4 text-left transition-all",
              active
                ? "border-terracotta bg-terracotta/5 ring-2 ring-terracotta/20"
                : "border-sand bg-white/80 hover:border-mist hover:bg-white",
            ].join(" ")}
          >
            <div className="flex w-full items-center justify-between">
              <span className="font-serif text-base font-medium text-ink">
                {option.label}
              </span>
              {active && (
                <span className="flex h-5 w-5 items-center justify-center rounded-full bg-terracotta text-xs text-white">
                  ✓
                </span>
              )}
            </div>
            {option.description && (
              <span className="mt-1 text-xs text-mist">
                {option.description}
              </span>
            )}
            {(option.price !== undefined || option.turnaroundDays !== undefined) && (
              <div className="mt-3 flex w-full items-center justify-between border-t border-sand/40 pt-2 text-xs">
                {option.price !== undefined && (
                  <span className="font-medium text-terracotta-deep">
                    Base: ₹{option.price}
                  </span>
                )}
                {option.turnaroundDays !== undefined && (
                  <span className="text-mist">
                    ~{option.turnaroundDays} days
                  </span>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
}
