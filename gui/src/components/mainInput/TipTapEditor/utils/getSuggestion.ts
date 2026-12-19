import { Editor, ReactRenderer } from "@tiptap/react";
import {
  ContextProviderDescription,
  ContextSubmenuItem,
  ContextSubmenuItemWithProvider,
} from "core";
import { MutableRefObject } from "react";
import tippy from "tippy.js";
import { IIdeMessenger } from "../../../../context/IdeMessenger";
import { AppDispatch } from "../../../../redux/store";
import AtMentionDropdown from "../../AtMentionDropdown";
import { ComboBoxItem, ComboBoxItemType, ComboBoxSubAction } from "../../types";
import { TIPPY_DIV_ID } from "../TipTapEditor";
import { SlashCommand } from "../extensions";

function getSuggestion(
  items: (props: { query: string }) => Promise<ComboBoxItem[]>,
  enterSubmenu: (editor: Editor, providerId: string) => void = (editor) => {},
  onClose: () => void = () => {},
  onOpen: () => void = () => {},
) {
  return {
    items,
    allowSpaces: true,
    render: () => {
      let component: any;
      let popup: any;
      let cleanupWidthTracking: (() => void) | undefined;
      let applyWidth: (() => void) | undefined;
      let latestClientRect: (() => any) | undefined;
      let getReferenceClientRect: (() => DOMRect | null) | undefined;

      const onExit = () => {
        cleanupWidthTracking?.();
        cleanupWidthTracking = undefined;
        applyWidth = undefined;
        popup?.[0]?.destroy();
        component?.destroy();
        onClose();
      };

      return {
        onStart: (props: any) => {
          component = new ReactRenderer(AtMentionDropdown, {
            props: { ...props, enterSubmenu, onClose: onExit },
            editor: props.editor,
          });

          if (!props.clientRect) {
            console.log("no client rect");
            return;
          }

          const container = document.getElementById(TIPPY_DIV_ID);

          if (!container) {
            console.log("no container");
            return;
          }

          // The composer sits at the bottom of the window. Pick the side with
          // room before tippy creates the popup.
          const rect = props.clientRect();
          const menuHeight = 330;
          const spaceBelow = window.innerHeight - (rect?.bottom ?? 0);
          const spaceAbove = rect?.top ?? 0;
          const placement =
            spaceBelow < menuHeight && spaceAbove > spaceBelow
              ? "top-start"
              : "bottom-start";

          // Match the dropdown to the composer's width (not the caret rect).
          // Prefer the composer that owns this editor, then fall back to the
          // first composer in the page.
          const composer =
            (
              props.editor?.view?.dom as HTMLElement | null | undefined
            )?.closest?.("[data-aiv-composer]") ??
            document.querySelector("[data-aiv-composer]");

          // Inset the dropdown from both sides of the composer so it sits
          // slightly narrower than the input box.
          const horizontalInset = 8;
          latestClientRect = props.clientRect;

          getReferenceClientRect = () => {
            const caretRect = latestClientRect?.();
            const composerRect = composer?.getBoundingClientRect();
            if (!composerRect || !caretRect) return caretRect;
            const left = composerRect.left + horizontalInset;
            const right =
              composerRect.right - horizontalInset > left + 1
                ? composerRect.right - horizontalInset
                : composerRect.right;
            return {
              top: caretRect.top,
              bottom: caretRect.bottom,
              left,
              right,
              width: right - left,
              height: caretRect.height ?? 0,
              x: left,
              y: caretRect.top,
              toJSON: () => ({}),
            } as DOMRect;
          };

          applyWidth = () => {
            const instance = popup?.[0];
            if (!instance) return;
            const composerRect = composer?.getBoundingClientRect();
            const viewportWidth = Math.max(0, window.innerWidth - 16);
            const availableWidth =
              (composerRect?.width ?? viewportWidth) - horizontalInset * 2;
            const width = Math.max(
              180,
              Math.min(availableWidth, viewportWidth),
            );
            const popper = instance.popper as HTMLElement | undefined;
            if (popper) {
              popper.style.width = `${width}px`;
              popper.style.maxWidth = `${width}px`;
              const box = popper.querySelector(
                ".tippy-box",
              ) as HTMLElement | null;
              if (box) {
                box.style.maxWidth = "none";
                box.style.width = "100%";
              }
              const content = popper.querySelector(
                ".tippy-content",
              ) as HTMLElement | null;
              if (content) {
                content.style.width = "100%";
                content.style.boxSizing = "border-box";
                content.style.padding = "0";
              }
            }
            requestAnimationFrame(() => {
              instance.popperInstance?.update();
            });
          };

          popup = tippy("body", {
            getReferenceClientRect: () => getReferenceClientRect?.() as any,
            appendTo: () => container,
            content: component.element,
            showOnCreate: true,
            interactive: true,
            trigger: "manual",
            placement,
            maxWidth: "none",
            onCreate: () => {
              applyWidth?.();

              cleanupWidthTracking?.();
              const observer =
                typeof ResizeObserver !== "undefined" && composer
                  ? new ResizeObserver(() => applyWidth?.())
                  : undefined;
              if (observer && composer) {
                observer.observe(composer);
              }
              const onWindowResize = () => applyWidth?.();
              window.addEventListener("resize", onWindowResize);
              cleanupWidthTracking = () => {
                observer?.disconnect();
                window.removeEventListener("resize", onWindowResize);
              };
            },
          });

          onOpen();
        },

        onUpdate(props: any) {
          component.updateProps({ ...props, enterSubmenu });

          if (!props.clientRect) {
            return;
          }

          latestClientRect = props.clientRect;
          popup[0].setProps({
            getReferenceClientRect: () => getReferenceClientRect?.() as any,
          });
          applyWidth?.();
        },

        onKeyDown(props: any) {
          if (props.event.key === "Escape") {
            popup[0].hide();

            return true;
          }

          return component.ref?.onKeyDown(props);
        },

        onExit,
      };
    },
  };
}

function getSubActionsForSubmenuItem(
  item: ContextSubmenuItem & { providerTitle: string },
  ideMessenger: IIdeMessenger,
): ComboBoxSubAction[] | undefined {
  if (item.providerTitle === "docs") {
    return [
      {
        label: "Open in new tab",
        icon: "trash",
        action: () => {
          ideMessenger.post("context/removeDocs", { startUrl: item.id });
        },
      },
    ];
  }

  return undefined;
}

export function getContextProviderDropdownOptions(
  availableContextProvidersRef: MutableRefObject<ContextProviderDescription[]>,
  getSubmenuContextItemsRef: MutableRefObject<
    (
      providerTitle: string | undefined,
      query: string,
    ) => ContextSubmenuItemWithProvider[]
  >,
  enterSubmenu: (editor: Editor, providerId: string) => void,
  onClose: () => void,
  onOpen: () => void,
  inSubmenu: MutableRefObject<string | undefined>,
  ideMessenger: IIdeMessenger,
) {
  const items = async ({ query }: { query: string }) => {
    if (inSubmenu.current) {
      const results = getSubmenuContextItemsRef.current(
        inSubmenu.current,
        query,
      );
      return results.map((result) => {
        return {
          ...result,
          label: result.title,
          type: inSubmenu.current as ComboBoxItemType,
          query: result.id,
          subActions: getSubActionsForSubmenuItem(result, ideMessenger),
        };
      });
    }

    const contextProviderMatches: ComboBoxItem[] =
      availableContextProvidersRef.current
        ?.filter(
          (provider) =>
            provider.title.toLowerCase().startsWith(query.toLowerCase()) ||
            provider.displayTitle.toLowerCase().startsWith(query.toLowerCase()),
        )
        .map((provider) => ({
          name: provider.displayTitle,
          description: provider.description,
          id: provider.title,
          title: provider.displayTitle,
          label: provider.displayTitle,
          renderInlineAs: provider.renderInlineAs,
          type: "contextProvider" as ComboBoxItemType,
          contextProvider: provider,
        }))
        .sort((c, _) => (c.id === "file" ? -1 : 1)) || [];

    if (contextProviderMatches.length) {
      contextProviderMatches.push({
        title: "Add more context providers",
        type: "action",
        action: () => {
          ideMessenger.post(
            "openUrl",
            "https://docs.aivenue.dev/customization/context-providers#built-in-context-providers",
          );
        },
        description: "",
      });
      return contextProviderMatches;
    }

    // No provider matches -> search all providers
    const results = getSubmenuContextItemsRef.current(undefined, query);
    return results.map((result) => {
      return {
        ...result,
        label: result.title,
        type: result.providerTitle as ComboBoxItemType,
        query: result.id,
        icon: result.icon,
      };
    });
  };

  return getSuggestion(items, enterSubmenu, onClose, onOpen);
}

export function getSlashCommandDropdownOptions(
  availableSlashCommandsRef: MutableRefObject<ComboBoxItem[]>,
  onClose: () => void,
  onOpen: () => void,
  ideMessenger: IIdeMessenger,
  dispatch: AppDispatch,
  inputId: string,
) {
  const items = async ({ query }: { query: string }) => {
    const options = [...availableSlashCommandsRef.current];

    const filteredCommands =
      query.length > 0
        ? options.filter((slashCommand) => {
            const sc = slashCommand.title.toLowerCase();
            const iv = query.toLowerCase();
            return sc.startsWith(iv);
          })
        : options;

    const commandItems = (filteredCommands || []).map((provider) => ({
      name: provider.title,
      description: provider.description,
      id: provider.title,
      title: provider.title,
      label: provider.title,
      type: (provider.type ?? SlashCommand.name) as ComboBoxItemType,
      content: provider.content,
      action: provider.action,
    }));

    if (query.length === 0 && commandItems.length === 0) {
      commandItems.push({
        title: "Create a prompt",
        type: "action",
        action: () =>
          ideMessenger.request("config/addLocalWorkspaceBlock", {
            blockType: "prompts",
          }),
        description: "",
        name: "",
        id: "",
        label: "",
        content: "",
      });
    }

    return commandItems;
  };
  return getSuggestion(items, undefined, onClose, onOpen);
}
