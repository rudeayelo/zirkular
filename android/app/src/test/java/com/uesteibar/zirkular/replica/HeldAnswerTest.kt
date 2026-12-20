package com.uesteibar.zirkular.replica

import com.uesteibar.zirkular.api.AnswerDraft
import com.uesteibar.zirkular.api.Credentials
import com.uesteibar.zirkular.api.Member
import com.uesteibar.zirkular.api.ZirkularApi
import com.uesteibar.zirkular.model.IssueStatus
import com.uesteibar.zirkular.session.StoredSession
import com.uesteibar.zirkular.ui.inbox.InboxReceiptData
import com.uesteibar.zirkular.ui.inbox.offersUndo
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.ExperimentalCoroutinesApi
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import kotlinx.coroutines.test.runCurrent
import kotlinx.coroutines.test.runTest
import kotlinx.serialization.json.Json
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.jsonObject
import kotlinx.serialization.json.put
import mockwebserver3.MockResponse
import mockwebserver3.MockWebServer
import okhttp3.OkHttpClient
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

/** An answer sent with `?hold=1`, and its Undo inside the window (ZKRL-7, upstream #50). */
@OptIn(ExperimentalCoroutinesApi::class)
class HeldAnswerTest {
    private val server = MockWebServer()
    private val api = ZirkularApi(OkHttpClient())
    private val ada = Member(id = "m_ada", kind = "human", name = "Ada", short = "Ada", avatar = "AD", createdAt = 1)
    private val bot = Member(id = "a_bot", kind = "agent", name = "Bot", short = "Bot", avatar = "orbit", createdAt = 2)
    private val project = Project(id = "p_1", key = "ZIR", name = "Zirkular", nextNumber = 2, createdAt = 10)
    private val issue = Issue(
        key = "ZIR-1", projectId = project.id, number = 1, title = "Task",
        status = IssueStatus.InProgress.wire, assigneeId = bot.id, rank = "a0",
        creatorId = ada.id, createdAt = 1, updatedAt = 1,
    )
    private val asked = AgentRequest(
        id = "r_1", issueKey = issue.key, from = bot.id, to = ada.id, title = "Pick",
        state = AgentRequest.PENDING, createdAt = 5,
    )
    private val draft = AnswerDraft(values = buildJsonObject { put("b1", "yes") })
    private val pendingJson =
        """{"request":{"id":"r_1","issue_key":"ZIR-1","from":"a_bot","to":"m_ada","title":"Pick","state":"pending","created_at":5},"events":[]"""
    private lateinit var session: StoredSession
    private val events = Channel<StreamItem>(Channel.UNLIMITED)

    @Before
    fun start() {
        server.start()
        val baseUrl = server.url("/").toString().trimEnd('/')
        session = StoredSession(baseUrl, "zkd_tok", ada)
    }

    @After
    fun stop() = server.close()

    private fun reply(body: String) =
        server.enqueue(MockResponse.Builder().code(200).addHeader("Content-Type", "application/json").body(body).build())

    private fun makeStore(scope: CoroutineScope): ReplicaStore {
        val initial = Replica(
            seq = 10,
            members = mapOf(ada.id to ada, bot.id to bot),
            projects = mapOf(project.id to project),
            issues = mapOf(issue.key to issue),
            requests = mapOf(asked.id to asked),
        )
        val backend = object : ReplicaBackend {
            override suspend fun snapshot(credentials: Credentials) = Snapshot(seq = initial.seq)
            override suspend fun me(credentials: Credentials) = Unit
            override suspend fun issueHistory(credentials: Credentials, key: String) = emptyList<LogEvent>()
        }
        val stream = object : SyncStream {
            override fun follow(credentials: Credentials, after: Long): Flow<StreamItem> = flow {
                emit(StreamItem.Opened)
                for (item in events) emit(item)
            }
        }
        val cache = object : ReplicaCache {
            override suspend fun load(server: String, memberId: String): Replica? = initial
            override suspend fun save(server: String, memberId: String, replica: Replica) = Unit
            override suspend fun clear() = Unit
        }
        // The local copy of a held answer waits for the log however long the test's virtual clock runs.
        return ReplicaStore(backend, stream, cache, scope, heldSettleMs = null)
    }

    @Test
    fun aHeldAnswerGoesOutWithTheQueryFlagAndTheSameBody() = runTest {
        reply("$pendingJson,\"held_until\":16000}")
        val changed = api.answerRequest(Credentials(session.server, "zkd_tok"), "r_1", draft, hold = true)
        val req = server.takeRequest()
        assertEquals("/api/requests/r_1/answer?hold=1", req.target)
        val body = Json.parseToJsonElement(req.body!!.utf8()).jsonObject
        assertEquals(setOf("values"), body.keys)
        assertEquals(16000L, changed.heldUntil)
    }

    @Test
    fun aHeldAnswerStaysAnsweredHereAndUndoTakesItBackWithNoFlash() = runTest {
        val store = makeStore(backgroundScope)
        store.start(session)
        runCurrent()
        val writes = ReplicaWrites(store, api)

        reply("$pendingJson,\"held_until\":16000}")
        val sent = writes.answerRequest("r_1", draft, hold = true)
        assertTrue(sent is WriteResult.Ok)
        assertEquals("/api/requests/r_1/answer?hold=1", server.takeRequest().target)
        // Nothing is in the log yet, but the screen shows the answer that went out.
        assertEquals(AgentRequest.PENDING, store.state.value.base.requests["r_1"]?.state)
        assertEquals(AgentRequest.ANSWERED, store.state.value.view.requests["r_1"]?.state)

        // Undo inside the window: the server drops it, and the request is pending again here the
        // moment Undo returns, before anything else runs: it never shows answered again on its way back.
        reply(pendingJson + "}")
        val undone = writes.reopenRequest("r_1")
        assertTrue(undone is WriteResult.Ok)
        assertEquals(AgentRequest.PENDING, store.state.value.view.requests["r_1"]?.state)
        assertEquals("/api/requests/r_1/reopen", server.takeRequest().target)
        runCurrent()
        assertEquals(AgentRequest.PENDING, store.state.value.view.requests["r_1"]?.state)
        assertTrue(store.state.value.overlays.isEmpty())
    }

    @Test
    fun aHeldAnswerKeepsItsLocalCopyUntilTheLogHasIt() = runTest {
        val store = makeStore(backgroundScope)
        store.start(session)
        runCurrent()
        val writes = ReplicaWrites(store, api)

        reply("$pendingJson,\"held_until\":16000}")
        assertTrue(writes.answerRequest("r_1", draft, hold = true) is WriteResult.Ok)
        runCurrent()
        assertEquals(1, store.state.value.overlays.size)

        // The server writes it when it comes due; the log brings it.
        val answered = LogEvent(
            seq = 11, at = 16000, actor = ada.id, kind = Kind.REQUEST_ANSWERED, issueKey = issue.key,
            payload = buildJsonObject {
                put("id", "r_1")
                put("values", buildJsonObject { put("b1", "yes") })
            },
        )
        events.send(StreamItem.Events(listOf(answered)))
        runCurrent()
        assertEquals(AgentRequest.ANSWERED, store.state.value.base.requests["r_1"]?.state)
        assertTrue(store.state.value.overlays.isEmpty())
    }

    @Test
    fun theReceiptOffersUndoOnlyInsideItsWindow() {
        val receipt = InboxReceiptData(id = 1, title = "Yes", onUndo = {}, undoUntil = 6000)
        assertTrue(offersUndoAt(receipt, 5999))
        assertFalse(offersUndoAt(receipt, 6000))
        assertTrue(offersUndoAt(receipt.copy(undoUntil = null), Long.MAX_VALUE))
        assertFalse(offersUndoAt(receipt.copy(onUndo = null), 0))
    }
}

private fun offersUndoAt(data: InboxReceiptData, now: Long) = offersUndo(data, now)
