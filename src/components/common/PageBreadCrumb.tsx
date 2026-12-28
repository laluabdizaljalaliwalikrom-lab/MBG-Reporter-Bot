"use client";

import React from "react";
import { Icon } from "@iconify/react";

interface BreadcrumbProps {
  pageTitle: string;
}

const PageBreadCrumb: React.FC<BreadcrumbProps> = ({ pageTitle }) => {
  return (
    <div className="mb-1 rounded-[7px] bg-lightsecondary px-6 py-5 flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-lg font-semibold text-foreground">{pageTitle}</h2>
      <nav aria-label="Breadcrumb">
        <ol className="flex items-center gap-1.5 text-sm font-medium text-muted-foreground">
          <li className="inline-flex items-center gap-1.5">
            <Icon icon="solar:home-2-linear" className="w-4 h-4" />
            <span>Dashboard</span>
          </li>
          <li>
            <Icon icon="solar:alt-arrow-right-linear" className="w-3.5 h-3.5" />
          </li>
          <li className="rounded-md bg-lightprimary px-2.5 py-0.5 text-xs text-primary font-semibold">
            {pageTitle}
          </li>
        </ol>
      </nav>
    </div>
  );
};

export default PageBreadCrumb;
