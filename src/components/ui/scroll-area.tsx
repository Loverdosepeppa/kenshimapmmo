import * as React from 'react';
import { cn } from '@/lib/utils';

function ScrollArea({ className, children, ...props }: React.ComponentProps<'div'>) {
  return (
    <div data-slot="scroll-area" className={cn('relative', className)} {...props}>
      <div
        data-slot="scroll-area-viewport"
        className="scrollbar-themed size-full overflow-y-auto overscroll-contain rounded-[inherit] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-1"
      >
        {children}
      </div>
    </div>
  );
}

export { ScrollArea };
