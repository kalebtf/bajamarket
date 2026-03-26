import * as React from "react"

import { cn } from "@/lib/utils"

function Card(props) {
  const { className, children, ...rest } = props
  return (
    <div
      className={cn("rounded-xl border bg-card text-card-foreground shadow", className)}
      {...rest}>
      {children}
    </div>
  )
}
Card.displayName = "Card"

function CardHeader(props) {
  const { className, children, ...rest } = props
  return (
    <div
      className={cn("flex flex-col space-y-1.5 p-6", className)}
      {...rest}>
      {children}
    </div>
  )
}
CardHeader.displayName = "CardHeader"

function CardTitle(props) {
  const { className, children, ...rest } = props
  return (
    <div
      className={cn("font-semibold leading-none tracking-tight", className)}
      {...rest}>
      {children}
    </div>
  )
}
CardTitle.displayName = "CardTitle"

function CardDescription(props) {
  const { className, children, ...rest } = props
  return (
    <div
      className={cn("text-sm text-muted-foreground", className)}
      {...rest}>
      {children}
    </div>
  )
}
CardDescription.displayName = "CardDescription"

function CardContent(props) {
  const { className, children, ...rest } = props
  return (
    <div className={cn("p-6 pt-0", className)} {...rest}>
      {children}
    </div>
  )
}
CardContent.displayName = "CardContent"

function CardFooter(props) {
  const { className, children, ...rest } = props
  return (
    <div
      className={cn("flex items-center p-6 pt-0", className)}
      {...rest}>
      {children}
    </div>
  )
}
CardFooter.displayName = "CardFooter"

export { Card, CardHeader, CardFooter, CardTitle, CardDescription, CardContent }
