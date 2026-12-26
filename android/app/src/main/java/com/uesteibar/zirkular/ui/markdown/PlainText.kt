package com.uesteibar.zirkular.ui.markdown

private val WHITESPACE = Regex("\\s+")

/**
 * Markdown as one line of plain words, with the marks taken off: the web's `plainText`. Answers
 * have no mentions, so a mention keeps its id.
 */
fun plainText(source: String): String =
    WHITESPACE.replace(parseMarkdown(source).joinToString(" ", transform = ::plainBlock), " ").trim()

private fun plainInline(parts: List<Inline>): String = parts.joinToString("") { p ->
    when (p) {
        is Inline.Text -> p.text
        is Inline.Code -> p.text
        Inline.Br -> " "
        is Inline.Strong -> plainInline(p.children)
        is Inline.Em -> plainInline(p.children)
        is Inline.Link -> plainInline(p.children)
        is Inline.Mention -> "@${p.id}"
        is Inline.IssueRef -> p.key
        is Inline.File -> p.alt
    }
}

private fun plainItem(item: List<Inline>, nested: List<Block>) = (listOf(plainInline(item)) + nested.map(::plainBlock)).joinToString(" ")

private fun plainList(items: List<List<Inline>>, nested: List<List<Block>>) =
    items.mapIndexed { k, item -> plainItem(item, nested.getOrNull(k).orEmpty()) }.joinToString(" ")

private fun plainBlock(b: Block): String = when (b) {
    is Block.Paragraph -> plainInline(b.children)
    is Block.Heading -> plainInline(b.children)
    is Block.Quote -> plainInline(b.children)
    is Block.Bullets -> plainList(b.items, b.nested)
    is Block.Numbered -> plainList(b.items, b.nested)
    is Block.Tasks -> b.items.joinToString(" ") { t -> plainItem(t.children, t.nested) }
    is Block.Pre -> b.text
    is Block.Table -> (listOf(b.head) + b.rows).flatten().joinToString(" ") { plainInline(it) }
    Block.Rule -> ""
}
