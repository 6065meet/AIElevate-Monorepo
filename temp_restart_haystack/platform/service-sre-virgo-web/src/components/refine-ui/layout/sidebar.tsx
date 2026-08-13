import { Button } from "@/components/ui/button";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Sidebar as ShadcnSidebar,
  SidebarContent as ShadcnSidebarContent,
  SidebarFooter as ShadcnSidebarFooter,
  SidebarHeader as ShadcnSidebarHeader,
  SidebarRail as ShadcnSidebarRail,
  SidebarTrigger as ShadcnSidebarTrigger,
  useSidebar as useShadcnSidebar,
} from "@/components/ui/sidebar";
import { usePendingApprovalCount } from "@/hooks/use-pending-approval-count";
import { usePermissions } from "@/hooks/use-permissions";
import { cn } from "@/lib/utils";
import { useLink, useMenu, useRefineOptions, type TreeMenuItem } from "@refinedev/core";
import { ChevronRight, ListIcon } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";

export function Sidebar() {
  const { open } = useShadcnSidebar();
  const { menuItems, selectedKey } = useMenu();
  const contentRef = useRef<HTMLDivElement>(null);
  const [indicatorStyle, setIndicatorStyle] = useState<React.CSSProperties>({
    opacity: 0,
    transform: "translateY(0)",
    height: "0px",
  });

  const { isAdmin, isLoading, isManager } = usePermissions();
  const pendingCount = usePendingApprovalCount(isManager);

  // Effect to track active item position
  useEffect(() => {
    if (!contentRef.current || !open) {
      setIndicatorStyle((prev) => ({ ...prev, opacity: 0 }));
      return;
    }

    // Find the active button by looking for bg-sidebar-primary class
    const activeButton = contentRef.current.querySelector(
      '[class*="bg-sidebar-primary"]'
    );
    if (!activeButton) {
      setIndicatorStyle((prev) => ({ ...prev, opacity: 0 }));
      return;
    }

    const containerRect = contentRef.current.getBoundingClientRect();
    const buttonRect = activeButton.getBoundingClientRect();

    setIndicatorStyle({
      opacity: 1,
      transform: `translateY(${buttonRect.top - containerRect.top}px)`,
      height: `${buttonRect.height}px`,
    });
  }, [selectedKey, open]);

  return (
    <ShadcnSidebar collapsible="icon" className={cn("border-none")}>
      <ShadcnSidebarRail />
      <SidebarHeader />
      <ShadcnSidebarContent
        className={cn(
          "transition-discrete",
          "duration-200",
          "flex",
          "flex-col",
          "gap-2",
          "pt-2",
          "pb-2",
          "border-r",
          "border-border",
          {
            "px-3": open,
            "px-0": !open,
          }
        )}
      >
        <div ref={contentRef} className="relative">
          {/* Indicator bar */}
          <span className="sidebar-indicator" style={indicatorStyle} />
          {/* Menu items — filter approvals for non-managers */}
          {menuItems
            .filter((item: TreeMenuItem) => {
              if (item.name === "approvals" && !isManager) return false;
              // Hide Teams and Employees for non-admins; also suppress while identity loads to prevent flash
              if (
                (item.name === "teams" || item.name === "users") &&
                (isLoading || !isAdmin)
              )
                return false;
              return true;
            })
            .map((item: TreeMenuItem) => (
              <SidebarItem
                key={item.key || item.name}
                item={item}
                selectedKey={selectedKey}
                badge={item.name === "approvals" ? pendingCount : undefined}
              />
            ))}
        </div>
      </ShadcnSidebarContent>
      <ShadcnSidebarFooter
        className={cn(
          "p-0",
          "border-t",
          "border-r",
          "border-border",
          "flex",
          "items-center",
          {
            "justify-center": !open,
            "justify-start pl-2": open,
          }
        )}
      >
        <ShadcnSidebarTrigger className={cn("text-muted-foreground", "my-1")} />
      </ShadcnSidebarFooter>
    </ShadcnSidebar>
  );
}

type MenuItemProps = {
  item: TreeMenuItem;
  selectedKey?: string;
  badge?: number;
};

function SidebarItem({ item, selectedKey, badge }: MenuItemProps) {
  const { open } = useShadcnSidebar();

  if (item.meta?.group) {
    return <SidebarItemGroup item={item} selectedKey={selectedKey} />;
  }

  if (item.children && item.children.length > 0) {
    if (open) {
      return <SidebarItemCollapsible item={item} selectedKey={selectedKey} />;
    }
    return <SidebarItemDropdown item={item} selectedKey={selectedKey} />;
  }

  return <SidebarItemLink item={item} selectedKey={selectedKey} badge={badge} />;
}

function SidebarItemGroup({ item, selectedKey }: MenuItemProps) {
  const { children } = item;
  const { open } = useShadcnSidebar();

  return (
    <div className={cn("border-t", "border-sidebar-border", "pt-4")}>
      <span
        className={cn(
          "ml-3",
          "block",
          "text-xs",
          "font-semibold",
          "uppercase",
          "text-muted-foreground",
          "transition-all",
          "duration-200",
          "overflow-hidden",
          {
            "h-8": open,
            "h-0": !open,
            "opacity-0": !open,
            "opacity-100": open,
            "pointer-events-none": !open,
            "pointer-events-auto": open,
          }
        )}
      >
        {getDisplayName(item)}
      </span>
      {children && children.length > 0 && (
        <div className={cn("flex", "flex-col")}>
          {children.map((child: TreeMenuItem) => (
            <SidebarItem
              key={child.key || child.name}
              item={child}
              selectedKey={selectedKey}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function SidebarItemCollapsible({ item, selectedKey }: MenuItemProps) {
  const { name, children } = item;

  const chevronIcon = (
    <ChevronRight
      className={cn(
        "h-4",
        "w-4",
        "shrink-0",
        "text-muted-foreground",
        "transition-transform",
        "duration-200",
        "group-data-[state=open]:rotate-90"
      )}
    />
  );

  return (
    <Collapsible key={`collapsible-${name}`} className={cn("w-full", "group")}>
      <CollapsibleTrigger asChild>
        <SidebarButton item={item} rightIcon={chevronIcon} />
      </CollapsibleTrigger>
      <CollapsibleContent className={cn("ml-6", "flex", "flex-col", "gap-2")}>
        {children?.map((child: TreeMenuItem) => (
          <SidebarItem
            key={child.key || child.name}
            item={child}
            selectedKey={selectedKey}
          />
        ))}
      </CollapsibleContent>
    </Collapsible>
  );
}

function SidebarItemDropdown({ item, selectedKey }: MenuItemProps) {
  const { children } = item;
  const Link = useLink();

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarButton item={item} />
      </DropdownMenuTrigger>
      <DropdownMenuContent side="right" align="start">
        {children?.map((child: TreeMenuItem) => {
          const { key: childKey } = child;
          const isSelected = childKey === selectedKey;

          return (
            <DropdownMenuItem key={childKey || child.name} asChild>
              <Link
                to={child.route || ""}
                className={cn("flex w-full items-center gap-2", {
                  "bg-accent text-accent-foreground": isSelected,
                })}
              >
                <ItemIcon
                  icon={child.meta?.icon ?? child.icon}
                  isSelected={isSelected}
                />
                <span>{getDisplayName(child)}</span>
              </Link>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function SidebarItemLink({ item, selectedKey, badge }: MenuItemProps) {
  const isSelected = item.key === selectedKey;

  return (
    <SidebarButton item={item} isSelected={isSelected} asLink={true} badge={badge} />
  );
}

function SidebarHeader() {
  const { title } = useRefineOptions();
  const { open, isMobile } = useShadcnSidebar();

  return (
    <ShadcnSidebarHeader
      className={cn(
        "p-0",
        "h-16",
        "border-b",
        "border-border",
        "flex-row",
        "items-center",
        "justify-between",
        "overflow-hidden"
      )}
    >
      <div
        className={cn(
          "whitespace-nowrap",
          "w-full",
          "flex",
          "flex-row",
          "h-full",
          "items-center",
          "gap-2",
          "transition-discrete",
          "duration-200",
          {
            "justify-center pl-0": !open,
            "justify-start pl-5": open,
          }
        )}
      >
        <div>{title.icon}</div>
        <h2
          className={cn(
            "text-sm",
            "font-bold",
            "transition-all",
            "duration-200",
            "overflow-hidden",
            {
              hidden: !open,
              "opacity-100 w-auto": open,
            }
          )}
        >
          {title.text}
        </h2>
      </div>

      {isMobile && (
        <ShadcnSidebarTrigger className={cn("text-muted-foreground", "mr-1.5")} />
      )}
    </ShadcnSidebarHeader>
  );
}

function getDisplayName(item: TreeMenuItem) {
  return item.meta?.label ?? item.label ?? item.name;
}

type IconProps = {
  icon: React.ReactNode;
  isSelected?: boolean;
};

function ItemIcon({ icon, isSelected }: IconProps) {
  return (
    <div
      className={cn("w-4", {
        "text-muted-foreground": !isSelected,
        "text-sidebar-primary-foreground": isSelected,
      })}
    >
      {icon ?? <ListIcon />}
    </div>
  );
}

type SidebarButtonProps = React.ComponentProps<typeof Button> & {
  item: TreeMenuItem;
  isSelected?: boolean;
  rightIcon?: React.ReactNode;
  asLink?: boolean;
  onClick?: () => void;
  badge?: number;
};

function SidebarButton({
  item,
  isSelected = false,
  rightIcon,
  asLink = false,
  className,
  onClick,
  badge,
  ...props
}: SidebarButtonProps) {
  const Link = useLink();
  const { open } = useShadcnSidebar();

  const buttonContent = (
    <>
      <ItemIcon icon={item.meta?.icon ?? item.icon} isSelected={isSelected} />
      <span
        className={cn("tracking-[-0.00875rem]", {
          "flex-1": rightIcon,
          "text-left": rightIcon,
          "line-clamp-1": !rightIcon,
          truncate: !rightIcon,
          "font-normal": !isSelected,
          "font-semibold": isSelected,
          "text-sidebar-primary-foreground": isSelected,
          "text-foreground": !isSelected,
          hidden: !open,
        })}
      >
        {getDisplayName(item)}
      </span>
      {rightIcon && open && rightIcon}
      {/* Notification badge — numbered when sidebar expanded */}
      {badge !== undefined && badge > 0 && open && (
        <span
          className={cn(
            "ml-auto",
            "min-w-5",
            "h-5",
            "rounded-full",
            "bg-destructive",
            "text-destructive-foreground",
            "text-xs",
            "font-bold",
            "flex",
            "items-center",
            "justify-center",
            "px-1"
          )}
        >
          {badge}
        </span>
      )}
    </>
  );

  const badgeDot = badge !== undefined && badge > 0 && !open && (
    <span
      className={cn(
        "absolute",
        "top-1",
        "right-1",
        "h-2",
        "w-2",
        "rounded-full",
        "bg-destructive"
      )}
    />
  );

  return (
    <Button
      asChild={!!(asLink && item.route)}
      variant="ghost"
      size="lg"
      className={cn(
        "relative flex w-full items-center gap-2 py-2 text-sm",
        {
          "justify-start !px-3": open,
          "justify-center !px-0": !open,
          "bg-sidebar-primary": isSelected,
          "hover:!bg-sidebar-primary/90": isSelected,
          "text-sidebar-primary-foreground": isSelected,
          "hover:text-sidebar-primary-foreground": isSelected,
        },
        className
      )}
      onClick={onClick}
      {...props}
    >
      {asLink && item.route ? (
        // When asChild=true, Slot requires exactly one child — keep badge dot inside Link
        <Link to={item.route} className={cn("flex w-full items-center gap-2")}>
          {buttonContent}
          {badgeDot}
        </Link>
      ) : (
        <>
          {buttonContent}
          {/* Red dot indicator — shown when sidebar collapsed and count > 0 */}
          {badgeDot}
        </>
      )}
    </Button>
  );
}

Sidebar.displayName = "Sidebar";
