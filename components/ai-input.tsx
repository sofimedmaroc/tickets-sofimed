"use client"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import { Children } from "react"
import type { ComponentProps, HTMLAttributes } from "react"

export type AIInputProps = HTMLAttributes<HTMLFormElement>

export const AIInput = ({ className, ...props }: AIInputProps) => (
  <form className={cn("w-full", className)} {...props} />
)

export type AIInputTextareaProps = HTMLAttributes<HTMLTextAreaElement>

export const AIInputTextarea = ({ className, ...props }: AIInputTextareaProps) => (
  <textarea
    className={cn(
      "w-full border rounded-md py-2 px-3 text-sm focus-visible:ring-0 focus:outline-none shadow-sm",
      className,
    )}
    {...props}
  />
)

export type AIInputToolbarProps = HTMLAttributes<HTMLDivElement>

export const AIInputToolbar = ({ className, ...props }: AIInputToolbarProps) => (
  <div
    className={cn("flex items-center justify-between p-3 bg-gray-50 border-t border-gray-200", className)}
    {...props}
  />
)

export type AIInputToolsProps = HTMLAttributes<HTMLDivElement>

export const AIInputTools = ({ className, ...props }: AIInputToolsProps) => (
  <div className={cn("flex items-center gap-2", className)} {...props} />
)

export type AIInputButtonProps = ComponentProps<typeof Button>

export const AIInputButton = ({ variant = "ghost", className, size, ...props }: AIInputButtonProps) => {
  const newSize = (size ?? Children.count(props.children) > 1) ? "default" : "sm"

  return (
    <Button
      type="button"
      variant={variant}
      size={newSize}
      className={cn(
        "shrink-0 gap-1.5 text-muted-foreground hover:text-foreground",
        newSize === "default" && "px-3",
        className,
      )}
      {...props}
    />
  )
}

export type AIInputSubmitProps = ComponentProps<typeof Button>

export const AIInputSubmit = ({ className, variant = "default", size = "default", ...props }: AIInputSubmitProps) => (
  <Button type="submit" variant={variant} size={size} className={cn("gap-1.5", className)} {...props} />
)
