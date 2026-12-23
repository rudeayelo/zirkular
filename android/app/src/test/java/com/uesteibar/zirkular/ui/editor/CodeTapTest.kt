package com.uesteibar.zirkular.ui.editor

import com.uesteibar.zirkular.replica.Replica
import org.junit.Assert.assertEquals
import org.junit.Test

/** What a tap on code in the editable description copies, and when it is a copy rather than a caret. */
class CodeTapTest {
    private val replica = Replica()

    private fun codes(raw: String) = planBlock(BlockKind.Paragraph, raw, replica).targets.filter { it.kind == ChipTargetKind.Code }

    @Test
    fun `each inline code copies its own text, without backticks, where it is drawn`() {
        // Drawn: "Run npm ci, then npm test now" (the backticks are hidden).
        assertEquals(
            listOf(
                ChipTarget(ChipTargetKind.Code, "npm ci", start = 4, end = 10),
                ChipTarget(ChipTargetKind.Code, "npm test", start = 17, end = 25),
            ),
            codes("Run `npm ci`, then `npm test` now"),
        )
        // Marks before a code shift it; spaces inside it are kept as written.
        assertEquals(listOf(ChipTarget(ChipTargetKind.Code, "git  log -1", start = 3, end = 14)), codes("**do** `git  log -1`"))
    }

    @Test
    fun `a code inside a link's label leaves the tap to the link`() {
        val targets = planBlock(BlockKind.Paragraph, "[`npm`](https://npmjs.com)", replica).targets
        assertEquals(listOf(ChipTargetKind.Url, ChipTargetKind.Code), targets.map { it.kind })
    }

    @Test
    fun `a tap on code copies only in the description and only while nobody is writing in it`() {
        val targets = planBlock(BlockKind.Paragraph, "See `make` at https://x.test", replica).targets
        fun kinds(followLinks: Boolean, openUrls: Boolean, editing: Boolean) =
            tappable(targets, followLinks, openUrls, editing).map { it.kind }.toSet()

        // The description, nothing focused: the code copies and the link opens.
        assertEquals(setOf(ChipTargetKind.Url, ChipTargetKind.Code), kinds(followLinks = true, openUrls = true, editing = false))
        // Someone is writing in it: the tap on code is a caret again, the link still opens.
        assertEquals(setOf(ChipTargetKind.Url), kinds(followLinks = true, openUrls = true, editing = true))
        // The comment composer and the new-issue sheet do not open links, nor copy code.
        assertEquals(emptySet<ChipTargetKind>(), kinds(followLinks = true, openUrls = false, editing = false))
    }
}
