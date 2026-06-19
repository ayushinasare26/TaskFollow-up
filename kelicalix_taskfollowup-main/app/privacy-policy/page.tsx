import Link from "next/link"
import { Button } from "@/components/ui/button"
import fs from "fs"
import path from "path"

export const metadata = {
  title: "Privacy Policy | TaskFollowUp",
  description: "Learn how TaskFollowUp collects, uses, and protects your personal information.",
}

function parseMarkdown(content: string) {
  const lines = content.split("\n")
  const elements: React.ReactNode[] = []
  let inList = false
  let listItems: string[] = []
  let key = 0

  const processInlineMarkdown = (text: string): React.ReactNode => {
    // Handle bold text
    const parts = text.split(/(\*\*[^*]+\*\*)/g)
    return parts.map((part, i) => {
      if (part.startsWith("**") && part.endsWith("**")) {
        return <strong key={i}>{part.slice(2, -2)}</strong>
      }
      return part
    })
  }

  const flushList = () => {
    if (listItems.length > 0) {
      elements.push(
        <ul key={key++} className="list-disc pl-6 space-y-2 mb-4">
          {listItems.map((item, i) => (
            <li key={i} className="text-muted-foreground">
              {processInlineMarkdown(item)}
            </li>
          ))}
        </ul>
      )
      listItems = []
    }
    inList = false
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]

    // Skip empty lines but flush list if we were in one
    if (line.trim() === "") {
      if (inList) flushList()
      continue
    }

    // Horizontal rule
    if (line.trim() === "---") {
      flushList()
      elements.push(<hr key={key++} className="my-8 border-border" />)
      continue
    }

    // Headers
    if (line.startsWith("# ")) {
      flushList()
      elements.push(
        <h1 key={key++} className="text-4xl font-bold mb-6">
          {line.slice(2)}
        </h1>
      )
      continue
    }

    if (line.startsWith("## ")) {
      flushList()
      elements.push(
        <h2 key={key++} className="text-2xl font-semibold mt-8 mb-4">
          {line.slice(3)}
        </h2>
      )
      continue
    }

    if (line.startsWith("### ")) {
      flushList()
      elements.push(
        <h3 key={key++} className="text-xl font-semibold mt-6 mb-3">
          {line.slice(4)}
        </h3>
      )
      continue
    }

    // List items
    if (line.startsWith("- ")) {
      inList = true
      listItems.push(line.slice(2))
      continue
    }

    // Regular paragraph
    flushList()
    elements.push(
      <p key={key++} className="text-muted-foreground mb-4 leading-relaxed">
        {processInlineMarkdown(line)}
      </p>
    )
  }

  // Flush any remaining list
  flushList()

  return elements
}

export default function PrivacyPolicyPage() {
  const filePath = path.join(process.cwd(), "content", "privacy-policy.md")
  const content = fs.readFileSync(filePath, "utf-8")
  const parsedContent = parseMarkdown(content)

  return (
    <div className="flex min-h-screen flex-col">
      {/* Header */}
      <header className="border-b">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2">
            <div className="text-2xl font-bold bg-gradient-to-r from-primary to-primary/80 bg-clip-text text-transparent">
              TaskFollowUp
            </div>
          </Link>
          <nav className="hidden md:flex items-center gap-6">
            <Link href="/#features" className="text-sm font-medium hover:text-primary transition-colors">
              Features
            </Link>
            <Link href="/pricing" className="text-sm font-medium hover:text-primary transition-colors">
              Pricing
            </Link>
            <Link href="/login">
              <Button variant="ghost" size="sm">Sign In</Button>
            </Link>
            <Link href="/signup">
              <Button size="sm">Get Started</Button>
            </Link>
          </nav>
        </div>
      </header>

      {/* Content */}
      <main className="flex-1 py-12 px-4">
        <div className="container mx-auto max-w-4xl">
          <article className="prose prose-gray dark:prose-invert max-w-none">
            {parsedContent}
          </article>
        </div>
      </main>

      {/* Footer */}
      <footer className="border-t py-8 px-4">
        <div className="container mx-auto text-center text-sm text-muted-foreground">
          <div className="flex justify-center gap-6 mb-4">
            <Link href="/privacy-policy" className="hover:text-primary transition-colors">
              Privacy Policy
            </Link>
            <Link href="/terms" className="hover:text-primary transition-colors">
              Terms of Service
            </Link>
          </div>
          <p>&copy; 2025 TaskFollowUp. All rights reserved.</p>
        </div>
      </footer>
    </div>
  )
}
