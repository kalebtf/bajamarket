"use client"

import * as React from "react"
import * as LabelPrimitive from "@radix-ui/react-label"
import { cva } from "class-variance-authority";

import { cn } from "@/lib/utils"

const labelVariants = cva(
  "text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70"
)

function Label(props) {
  const { className, children, ...rest } = props
  return (
    <LabelPrimitive.Root className={cn(labelVariants(), className)} {...rest}>
      {children}
    </LabelPrimitive.Root>
  )
}
Label.displayName = "Label"

export { Label }
