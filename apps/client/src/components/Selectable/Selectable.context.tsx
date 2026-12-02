import { createContext, MouseEvent, ReactNode, useContext } from "react";
import { Checkbox } from "@mui/material";
import clsx from "clsx";
import { uniq } from "../../services/tools";
import { Pointer } from "../../services/pointer";
import s from "./index.module.css";

function hasAdditiveSelectKeyPressed(ctrlKey: boolean, metaKey: boolean) {
  const isMac = /mac/i.test(navigator.platform);
  if (isMac) {
    return metaKey;
  }
  return ctrlKey;
}

type EraseType = "yes" | "no" | "ifnotselected";

interface SelectableContext {
  selected: number[];
  select: (index: number, erase: EraseType) => void;
  selectTo: (index: number) => void;
  toggle: (index: number) => void;
  // Shows a checkbox on each item, a click toggles the item
  checkboxMode: boolean;
}

export const SelectableContext = createContext<SelectableContext>({
  selected: [],
  select: () => {},
  selectTo: () => {},
  toggle: () => {},
  checkboxMode: false,
});

interface SelectableContextProviderProps {
  children: ReactNode;
  selected: number[];
  setSelected: (selected: number[]) => void;
  checkboxMode?: boolean;
}

export const SelectableContextProvider = ({
  children,
  selected,
  setSelected,
  checkboxMode = false,
}: SelectableContextProviderProps) => {
  const handleSelect = (index: number, erase: EraseType) => {
    if (erase === "yes") {
      setSelected([index]);
    } else if (erase === "no") {
      setSelected(uniq([...selected, index]));
    } else if (erase === "ifnotselected") {
      const isSelected = selected.indexOf(index) !== -1;
      if (!isSelected) {
        setSelected([index]);
      }
    }
  };

  const handleToggle = (index: number) => {
    if (selected.includes(index)) {
      setSelected(selected.filter((i) => i !== index));
    } else {
      setSelected([...selected, index]);
    }
  };

  const handleSelectTo = (index: number) => {
    const lastSelected = selected.at(-1);
    if (lastSelected === undefined) {
      setSelected([index]);
      return;
    }
    const order = Math.sign(index - lastSelected);
    console.log(order);
    const addedIndexes: number[] = [];
    for (
      let i = lastSelected;
      order < 0 ? i >= index : i <= index;
      i += order
    ) {
      addedIndexes.push(i);
    }
    setSelected(uniq([...selected, ...addedIndexes]));
  };

  return (
    <SelectableContext.Provider
      value={{
        selected,
        select: handleSelect,
        selectTo: handleSelectTo,
        toggle: handleToggle,
        checkboxMode,
      }}>
      {children}
    </SelectableContext.Provider>
  );
};

interface SelectableProps {
  index: number;
  children: ReactNode;
}

export const Selectable = ({ children, index }: SelectableProps) => {
  const { selected, select, selectTo, toggle, checkboxMode } =
    useContext(SelectableContext);
  const isSelected = selected.indexOf(index) !== -1;

  const handleClick = (event: MouseEvent) => {
    if (Pointer.type !== "mouse") {
      return;
    }

    event.preventDefault();
    event.stopPropagation();
    if (event.shiftKey) {
      selectTo(index);
    } else if (checkboxMode) {
      toggle(index);
    } else {
      select(
        index,
        hasAdditiveSelectKeyPressed(event.ctrlKey, event.metaKey)
          ? "no"
          : "yes",
      );
    }
  };

  if (checkboxMode) {
    return (
      <div
        className={clsx(s.root, s.withCheckbox, isSelected && s.selected)}
        onClick={handleClick}>
        <div className={s.checkbox}>
          <Checkbox
            size="small"
            checked={isSelected}
            onClick={(event) => event.stopPropagation()}
            onChange={() => toggle(index)}
          />
        </div>
        <div className={s.content}>{children}</div>
      </div>
    );
  }

  return (
    <div
      className={clsx(s.root, isSelected && s.selected)}
      onClick={handleClick}>
      {children}
    </div>
  );
};

// Keeps a header row aligned with the items when checkboxes are shown
export const SelectableHeader = ({ children }: { children: ReactNode }) => {
  const { checkboxMode } = useContext(SelectableContext);

  if (!checkboxMode) {
    return children;
  }
  return (
    <div className={s.withCheckbox}>
      <div className={s.checkbox} />
      <div className={s.content}>{children}</div>
    </div>
  );
};
