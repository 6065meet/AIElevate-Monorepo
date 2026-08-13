import * as React from "react";
import { Lock, RotateCcw, ScrollText, TicketCheck } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface ComingSoonToolCardProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  tooltipText: string;
}

function ComingSoonToolCard({
  icon,
  title,
  description,
  tooltipText,
}: ComingSoonToolCardProps) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div
          className="relative opacity-50 cursor-not-allowed h-full"
          aria-disabled="true"
          tabIndex={0}
          aria-label={`${title} — coming soon`}
        >
          <Card className="pointer-events-none select-none h-full">
            <CardHeader className="flex flex-row items-center gap-3">
              {icon}
              <div>
                <CardTitle className="text-base">{title}</CardTitle>
                <CardDescription className="mt-1">{description}</CardDescription>
              </div>
            </CardHeader>
            <CardContent>
              <Badge variant="outline" className="gap-1.5">
                <Lock className="h-3 w-3" />
                Coming Soon
              </Badge>
            </CardContent>
          </Card>
        </div>
      </TooltipTrigger>
      <TooltipContent>{tooltipText}</TooltipContent>
    </Tooltip>
  );
}

export function LogsRetrievalCard() {
  return (
    <ComingSoonToolCard
      icon={<ScrollText className="h-8 w-8 text-muted-foreground" />}
      title="Logs Retrieval"
      description="Search and export tenant application logs"
      tooltipText="Retrieve and search tenant application logs — coming soon"
    />
  );
}

export function ServiceRestartCard() {
  return (
    <ComingSoonToolCard
      icon={<RotateCcw className="h-8 w-8 text-muted-foreground" />}
      title="Service Restart"
      description="Restart tenant application services"
      tooltipText="Safely restart tenant services with health monitoring — coming soon"
    />
  );
}

export function SupportTicketsCard() {
  return (
    <ComingSoonToolCard
      icon={<TicketCheck className="h-8 w-8 text-muted-foreground" />}
      title="Support Tickets"
      description="Create and track support tickets"
      tooltipText="Create, assign, and track support tickets for tenants — coming soon"
    />
  );
}
