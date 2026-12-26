@file:OptIn(ExperimentalCoroutinesApi::class)

package com.uesteibar.zirkular.ui.inbox

import androidx.compose.ui.text.TextRange
import com.uesteibar.zirkular.replica.AgentRequest
import com.uesteibar.zirkular.replica.Answer
import com.uesteibar.zirkular.ui.editor.BlockInput
import com.uesteibar.zirkular.ui.editor.EditorState
import com.uesteibar.zirkular.ui.editor.LEAD
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.test.TestScope
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.JsonObject
import kotlinx.serialization.json.JsonPrimitive
import kotlinx.serialization.json.jsonArray
import kotlinx.serialization.json.jsonObject
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNotEquals
import org.junit.Test

private fun request(blocks: String) = AgentRequest(
    id = "r1",
    issueKey = "ZIR-1",
    from = "tenex",
    to = "ada",
    title = "Which one?",
    blocks = Json.parseToJsonElement(blocks).jsonArray,
    state = AgentRequest.ANSWERED,
    createdAt = 1_000L,
)

private val FREE_TEXT = request("""[{"type":"free_text","id":"why"}]""")
private val CHOICE = request("""[{"type":"choice","id":"db","options":[{"id":"pg","label":"Postgres"}]}]""")
private val APPROVAL = request("""[{"type":"approval","id":"go"}]""")

private fun answered(r: AgentRequest, values: String? = null, words: String? = null) =
    r.copy(answer = Answer(values = values?.let { Json.parseToJsonElement(it).jsonObject }, words = words, at = 2_000L, by = "ada"))

/** An answer's editor with the caret in its one field, as a tap on the field leaves it. */
private fun answerEditor(scope: TestScope): EditorState {
    val editor = EditorState("", scope)
    val block = editor.doc.blocks.single()
    editor.field(block)
    editor.focusChanged(block.id, true)
    return editor
}

/** Types [text] at the caret, as a keyboard does, one character at a time: a line break is the Enter key. */
private fun TestScope.type(editor: EditorState, text: String, paste: Boolean = false) {
    for (chunk in if (paste) listOf(text) else text.map(Char::toString)) {
        val block = editor.doc.blocks.first { it.id == editor.focusedId }
        editor.field(block).edit {
            val at = selection
            replace(at.min, at.max, chunk)
            selection = TextRange(at.min + chunk.length)
            with(BlockInput(block.id, block.kind, editor)) { transformInput() }
        }
        editor.fieldChanged(block.id)
        runCurrent()
        settle(editor)
    }
}

/** What the screen does with a focus request: the field asked for takes the caret. */
private fun settle(editor: EditorState) {
    val request = editor.focusRequest ?: return
    val next = editor.doc.blocks.first { it.id == request.blockId }
    editor.field(next)
    editor.focusedId?.takeIf { it != next.id }?.let { editor.focusChanged(it, false) }
    editor.focusChanged(next.id, true)
    editor.field(next).edit { selection = TextRange(LEAD.length + request.caret) }
    editor.clearFocusRequest(request)
}

/** What goes to the server for a free-text request answered with [text]. */
private fun sent(text: String) = toApiAnswerDraft(FREE_TEXT, DecisionDraft(values = mapOf("why" to BlockValue.FreeText(text)))).values

class AnswerMarkdownTest {

    @Test
    fun `plain text typed into an answer reaches the agent as typed`() = runTest {
        val editor = answerEditor(this)
        var typed = ""
        editor.onChange = { typed = writtenMarkdown(editor) }
        type(editor, "a_b * c and 1.5 < 2, see #12 and [x]\nthe file is /srv/a_b/c_d.txt")
        type(editor, "\n    indented, pasted line one\npasted *line* two", paste = true)
        type(editor, "\n    a paragraph that starts indented")
        val expected = "a_b * c and 1.5 < 2, see #12 and [x]\n\nthe file is /srv/a_b/c_d.txt\n    indented, pasted line one\npasted *line* two\n\n    a paragraph that starts indented"
        assertEquals(expected, typed)
        assertEquals(JsonObject(mapOf("why" to JsonObject(mapOf("type" to JsonPrimitive("free_text"), "text" to JsonPrimitive(expected))))), sent(typed))
    }

    @Test
    fun `formatting typed into an answer goes as Markdown`() = runTest {
        val editor = answerEditor(this)
        type(editor, "Use **Postgres** for *now*\n- one\ntwo\n\n`ok`")
        assertEquals("Use **Postgres** for *now*\n\n- one\n- two\n\n`ok`", writtenMarkdown(editor))
    }

    @Test
    fun `an emptied answer is nothing, not the marker of its list`() = runTest {
        val editor = answerEditor(this)
        type(editor, "- x")
        val block = editor.doc.blocks.single()
        editor.field(block).edit { replace(LEAD.length, length, "") }
        editor.fieldChanged(block.id)
        runCurrent()
        assertNotEquals("", editor.markdown)
        assertEquals("", writtenMarkdown(editor))
    }

    @Test
    fun `a sent answer is plain words where it is a line`() {
        val words = answered(CHOICE, words = "**Neither**: use `duck_db`\n\n- one\n- two")
        assertEquals("Neither: use duck_db\none\ntwo", summarize(words, words.answer!!))
        assertEquals("Neither: use duck_db", answerSummary(words))

        val text = answered(FREE_TEXT, values = """{"why":{"type":"free_text","text":"Use [the docs](https://x.test) *first*"}}""")
        assertEquals("Use the docs first", answerSummary(text))
        assertEquals("Use the docs first", answerLine(FREE_TEXT, DecisionDraft(values = mapOf("why" to BlockValue.FreeText("Use [the docs](https://x.test) *first*")))))

        val note = answered(APPROVAL, values = """{"go":{"type":"approval","approved":true,"note":"Ship it **today**\nthen tell me"}}""")
        assertEquals("Ship it today", answerNote(note))
    }

    @Test
    fun `an answer written before it was Markdown keeps its words in its line`() {
        val old = answered(FREE_TEXT, values = """{"why":{"type":"free_text","text":"First a_b * c\nthen #12 at 1.5 < 2"}}""")
        assertEquals("First a_b * c\nthen #12 at 1.5 < 2", summarize(old, old.answer!!))
    }
}
