import {
  CheckIcon,
  ChevronUpDownIcon,
  CubeIcon,
  MagnifyingGlassIcon,
} from "@heroicons/react/24/outline";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Transition,
} from "../../components/ui";
import { DisplayInfo } from "../../pages/AddNewModel/configs/models";

export interface OptionGroup {
  label: string;
  options: DisplayInfo[];
}

interface ModelSelectionListboxProps {
  /** Model selection listbox for choosing AI providers */
  selectedProvider: DisplayInfo;
  setSelectedProvider: (val: DisplayInfo) => void;
  /** Shown in order, each under its label; empty groups are hidden */
  groups: OptionGroup[];
  searchPlaceholder?: string;
}

/**
 * Simple fuzzy search algorithm
 * Returns a score based on how well the query matches the text
 */
function fuzzyScore(query: string, text: string): number {
  const q = query.toLowerCase();
  const t = text.toLowerCase();

  if (!q) return 1; // Empty query matches everything
  if (!t) return 0;

  let score = 0;
  let queryIdx = 0;
  let lastMatchIdx = -1;

  for (let i = 0; i < t.length && queryIdx < q.length; i++) {
    if (t[i] === q[queryIdx]) {
      score += 1 + (lastMatchIdx === i - 1 ? 5 : 0); // Bonus for consecutive matches
      lastMatchIdx = i;
      queryIdx++;
    }
  }

  // Return 0 if not all query characters were found
  return queryIdx === q.length ? score / t.length : 0;
}

function OptionIcon({ option }: { option: DisplayInfo }) {
  if (option.title === "Autodetect") {
    return <CubeIcon className="mr-2 h-4 w-4" />;
  }
  if (!window.vscMediaUrl || !option.icon) {
    return <span className="mr-2 h-4 w-4" />;
  }
  return (
    <img
      src={`${window.vscMediaUrl}/logos/${option.icon}`}
      className="mr-2 h-4 w-4 object-contain object-center"
    />
  );
}

function ModelSelectionListbox({
  selectedProvider,
  setSelectedProvider,
  groups,
  searchPlaceholder = "Search models...",
}: ModelSelectionListboxProps) {
  const [searchQuery, setSearchQuery] = useState("");

  // Clear search query when provider changes
  useEffect(() => {
    setSearchQuery("");
  }, [selectedProvider]);

  const filteredGroups = useMemo(
    () =>
      groups
        .map((group) => ({
          label: group.label,
          options: !searchQuery
            ? group.options
            : group.options
                .map((option) => ({
                  option,
                  score: fuzzyScore(searchQuery, option.title),
                }))
                .filter(({ score }) => score > 0)
                .sort((a, b) => b.score - a.score)
                .map(({ option }) => option),
        }))
        .filter((group) => group.options.length > 0),
    [searchQuery, groups],
  );

  return (
    <Listbox
      value={selectedProvider}
      onChange={(value) => {
        setSelectedProvider(value);
        setSearchQuery("");
      }}
    >
      <div className="relative mb-2 mt-1">
        <ListboxButton className="bg-background border-border text-foreground hover:bg-input relative m-0 grid h-full w-full cursor-pointer grid-cols-[1fr_auto] items-center rounded-lg border border-solid py-2 pl-3 pr-10 text-left focus:outline-none">
          <span className="flex items-center">
            <OptionIcon option={selectedProvider} />
            <span className="text-xs">{selectedProvider.title}</span>
          </span>
          <span className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-2">
            <ChevronUpDownIcon
              className="text-description-muted h-5 w-5"
              aria-hidden="true"
            />
          </span>
        </ListboxButton>

        <Transition
          as={Fragment}
          leave="transition ease-in duration-100"
          leaveFrom="opacity-100"
          leaveTo="opacity-0"
        >
          <ListboxOptions className="bg-input border-border absolute left-0 top-full z-10 mt-1 flex h-fit w-full flex-col overflow-y-auto rounded-lg border border-solid p-0 shadow-lg focus:outline-none [&]:!max-h-[40vh]">
            <div className="border-border bg-input sticky top-0 z-10 border-b p-2">
              <div className="bg-background border-border flex items-center rounded-md border pl-2">
                <MagnifyingGlassIcon className="text-description-muted h-4 w-4" />
                <input
                  type="text"
                  placeholder={searchPlaceholder}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="bg-background text-foreground placeholder-description-muted w-full border-0 px-2 py-1.5 outline-none"
                  onClick={(e) => e.stopPropagation()}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto">
              {filteredGroups.length === 0 ? (
                <div className="text-description-muted px-3 py-4 text-center text-xs">
                  No results for "{searchQuery}"
                </div>
              ) : (
                filteredGroups.map((group) => (
                  <div key={group.label} className="py-1">
                    <div className="text-description-muted px-3 py-1 text-[10px] font-semibold uppercase tracking-wider">
                      {group.label}
                    </div>
                    {group.options.map((option) => (
                      <ListboxOption
                        key={`${group.label}-${option.title}`}
                        className={({ selected }: { selected: boolean }) =>
                          `${selected ? "bg-list-active" : "bg-input"} hover:bg-list-active hover:text-list-active-foreground relative flex cursor-pointer select-none items-center justify-between gap-2 px-3 py-1.5`
                        }
                        value={option}
                      >
                        {({ selected }) => (
                          <>
                            <div className="flex items-center">
                              <OptionIcon option={option} />
                              <span className="text-xs">{option.title}</span>
                            </div>
                            {selected && (
                              <CheckIcon
                                className="h-3 w-3"
                                aria-hidden="true"
                              />
                            )}
                          </>
                        )}
                      </ListboxOption>
                    ))}
                  </div>
                ))
              )}
            </div>
          </ListboxOptions>
        </Transition>
      </div>
    </Listbox>
  );
}

export default ModelSelectionListbox;
