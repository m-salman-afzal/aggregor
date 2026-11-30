import {Skeleton} from "@pkg/ui/src/components/base/skeleton.tsx";

export const SessionRowSkeleton = () => (
  <li aria-hidden className="flex flex-col gap-1 py-1.5 pr-2 pl-5">
    <span className="flex h-[1lh] items-center gap-2">
      <Skeleton className="size-4 rounded-full" />
      <Skeleton className="h-2.5 w-3/5" />
    </span>
    <span className="flex h-[1lh] items-center pl-6 text-xs">
      <Skeleton className="h-2 w-2/5" />
    </span>
  </li>
);
