(() => {
  "use strict";

  const SCENARIOS = [
    {
      name: "Scenario 1: Normal Load",
      config: { arrivalRate: 10, serverCount: 1, slots: 2, procTime: 100, reqNet: 20, resNet: 20 },
      description: "Incoming demand is lower than processing capacity. The server has enough resources to handle incoming requests. Queue waiting time should remain low under steady traffic."
    },
    {
      name: "Scenario 2: Near Saturation",
      config: { arrivalRate: 19, serverCount: 1, slots: 2, procTime: 100, reqNet: 20, resNet: 20 },
      description: "The server is operating near its theoretical processing capacity. Small traffic bursts or variations in processing time can cause requests to wait in the queue."
    },
    {
      name: "Scenario 3: Server Overload",
      config: { arrivalRate: 50, serverCount: 1, slots: 2, procTime: 100, reqNet: 20, resNet: 20 },
      description: "Incoming demand exceeds processing capacity. Throughput cannot sustainably match the arrival rate. The queue grows, latency increases, and requests may eventually be rejected or timed out."
    },
    {
      name: "Scenario 4: Horizontal Scaling",
      config: { arrivalRate: 50, serverCount: 3, slots: 2, procTime: 100, reqNet: 20, resNet: 20 },
      description: "Adding servers increases total theoretical processing capacity. The load balancer distributes incoming requests across multiple servers, reducing pressure on individual servers and potentially reducing queue waiting time."
    },
    {
      name: "Scenario 5: Vertical Scaling",
      config: { arrivalRate: 50, serverCount: 1, slots: 6, procTime: 100, reqNet: 20, resNet: 20 },
      description: "Increasing the processing capacity of an individual server allows more requests to be processed concurrently. In this simplified model, increasing processing slots represents vertical scaling."
    },
    {
      name: "Scenario 6: High Network Latency",
      config: { arrivalRate: 30, serverCount: 3, slots: 2, procTime: 100, reqNet: 300, resNet: 300 },
      description: "The servers have sufficient processing capacity, but network delays increase end-to-end latency. Under a constant arrival-rate workload, high network latency does not necessarily reduce server processing throughput."
    },
    {
      name: "Scenario 7: Slow Backend Processing",
      config: { arrivalRate: 20, serverCount: 1, slots: 2, procTime: 500, reqNet: 20, resNet: 20 },
      description: "Increasing processing time reduces the number of requests that each processing slot can complete per second. The system becomes overloaded even though the incoming request rate has not changed."
    },
    {
      name: "Scenario 8: Traffic Spike",
      config: { arrivalRate: 20, serverCount: 2, slots: 2, procTime: 100, reqNet: 20, resNet: 20 },
      spike: { spikeRate: 200, durationMs: 5000, normalRate: 20 },
      description: "A sudden increase in incoming traffic temporarily exceeds processing capacity. Requests accumulate in queues. After traffic returns to normal, the system can gradually process the backlog."
    }
  ];

  // --- Simulation State ---
  const state = {
    running: false,
    paused: false,
    simTimeMs: 0,
    lastRealTs: null,
    arrivalAccumMs: 0,
    nextReqId: 1,
    rrIndex: 0,
    spikeRemainingMs: 0,
    normalRateAfterSpike: 20,
    config: {
      arrivalRate: 30,
      serverCount: 1,
      slots: 2,
      procTime: 100,
      reqNet: 20,
      resNet: 20,
      maxQueue: 100,
      timeout: 5000,
      algorithm: "round-robin",
      speed: 1
    },
    servers: [],
    requests: [],
    inFlight: [],
    successLatencies: [],
    queueWaits: [],
    counts: {
      generated: 0,
      successful: 0,
      failed: 0,
      rejected: 0,
      timedOut: 0
    },
    events: {
      arrivals: [],
      successes: [],
      failures: [],
      queueWaits: []
    },
    history: [],
    lastHistoryMs: 0,
    lastQueueLen: 0,
    selectedReqId: null
  };

  function createServer(id) {
    return {
      id,
      enabled: true,
      queue: [],
      processing: [],
      assigned: 0,
      completed: 0,
      failed: 0,
      busySlotTimeMs: 0,
      completedTimestamps: []
    };
  }

  function syncServerCount(target) {
    while (state.servers.length < target) {
      state.servers.push(createServer(state.servers.length + 1));
    }
    while (state.servers.length > target) {
      const removed = state.servers.pop();
      // Gracefully cancel remaining requests on removed server to keep invariant
      for (const req of removed.queue.concat(removed.processing)) {
        failRequest(req, "Server removed");
      }
      removed.queue = [];
      removed.processing = [];
    }
  }

  function getEligibleServers() {
    return state.servers.filter(s => s.enabled);
  }

  function selectServer() {
    const eligible = getEligibleServers();
    if (eligible.length === 0) return null;

    if (state.config.algorithm === "round-robin") {
      const server = eligible[state.rrIndex % eligible.length];
      state.rrIndex = (state.rrIndex + 1) % eligible.length;
      return server;
    }
    if (state.config.algorithm === "least-outstanding") {
      let best = eligible[0];
      let minLoad = best.queue.length + best.processing.length;
      for (const s of eligible) {
        const load = s.queue.length + s.processing.length;
        if (load < minLoad) {
          minLoad = load;
          best = s;
        }
      }
      return best;
    }
    return eligible[Math.floor(Math.random() * eligible.length)];
  }

  function generateRequest() {
    const req = {
      requestId: `REQ-${state.nextReqId++}`,
      createdAt: state.simTimeMs,
      loadBalancerArrivalAt: state.simTimeMs + state.config.reqNet,
      assignedServerId: null,
      queuedAt: null,
      processingStartedAt: null,
      processingCompletedAt: null,
      responseReceivedAt: null,
      queueWaitingTime: 0,
      processingTime: null,
      reqNetDelay: state.config.reqNet,
      resNetDelay: state.config.resNet,
      totalLatency: null,
      status: "to-lb",
      failureReason: null,
      timeoutAt: state.simTimeMs + state.config.timeout
    };
    state.counts.generated++;
    state.events.arrivals.push(state.simTimeMs);
    state.inFlight.push(req);
    state.requests.push(req);
    if (state.requests.length > 500) {
      state.requests.shift();
    }
  }

  function failRequest(req, reason, isTimeout = false) {
    if (req.status === "success" || req.status === "failed") return;
    req.status = "failed";
    req.failureReason = reason;
    req.totalLatency = state.simTimeMs - req.createdAt;
    state.counts.failed++;
    if (isTimeout) state.counts.timedOut++;
    else state.counts.rejected++;
    state.events.failures.push(state.simTimeMs);

    if (req.assignedServerId != null) {
      const srv = state.servers.find(s => s.id === req.assignedServerId);
      if (srv) {
        srv.failed++;
        srv.queue = srv.queue.filter(r => r !== req);
        srv.processing = srv.processing.filter(r => r !== req);
      }
    }
    state.inFlight = state.inFlight.filter(r => r !== req);
  }

  function stepSimulation(dtSimMs) {
    const steps = Math.max(1, Math.ceil(dtSimMs / 10));
    const subDt = dtSimMs / steps;

    for (let i = 0; i < steps; i++) {
      state.simTimeMs += subDt;

      // Traffic spike timer
      if (state.spikeRemainingMs > 0) {
        state.spikeRemainingMs -= subDt;
        if (state.spikeRemainingMs <= 0) {
          state.config.arrivalRate = state.normalRateAfterSpike;
          document.getElementById("ctrlArrivalRate").value = state.normalRateAfterSpike;
          document.getElementById("valArrivalRate").textContent = `${state.normalRateAfterSpike} RPS`;
        }
      }

      // 1. Generate requests
      const intervalMs = 1000 / Math.max(1, state.config.arrivalRate);
      state.arrivalAccumMs += subDt;
      while (state.arrivalAccumMs >= intervalMs) {
        state.arrivalAccumMs -= intervalMs;
        generateRequest();
      }

      // 2. Check timeouts & update busy slot time
      for (const s of state.servers) {
        s.busySlotTimeMs += s.processing.length * subDt;
      }

      const activeSnapshot = state.inFlight.slice();
      for (const req of activeSnapshot) {
        if (req.status === "failed" || req.status === "success") continue;

        if (state.simTimeMs >= req.timeoutAt) {
          failRequest(req, "Request timeout", true);
          continue;
        }

        // 3. Request arrives at Load Balancer
        if (req.status === "to-lb" && state.simTimeMs >= req.loadBalancerArrivalAt) {
          const server = selectServer();
          if (!server) {
            failRequest(req, "No enabled servers");
            continue;
          }
          req.assignedServerId = server.id;
          server.assigned++;

          if (server.processing.length < state.config.slots) {
            req.status = "processing";
            req.queuedAt = state.simTimeMs;
            req.processingStartedAt = state.simTimeMs;
            req.queueWaitingTime = 0;
            req.processingTime = state.config.procTime;
            req.processingCompletedAt = state.simTimeMs + req.processingTime;
            server.processing.push(req);
          } else if (server.queue.length < state.config.maxQueue) {
            req.status = "queued";
            req.queuedAt = state.simTimeMs;
            server.queue.push(req);
          } else {
            failRequest(req, "Queue full");
          }
        }
        // 4. Processing completed
        else if (req.status === "processing" && state.simTimeMs >= req.processingCompletedAt) {
          const server = state.servers.find(s => s.id === req.assignedServerId);
          if (server) {
            server.processing = server.processing.filter(r => r !== req);
          }
          req.status = "to-client";
          req.responseReceivedAt = state.simTimeMs + state.config.resNet;

          // Promote next FIFO queued request
          if (server && server.queue.length > 0 && server.processing.length < state.config.slots) {
            const next = server.queue.shift();
            next.status = "processing";
            next.processingStartedAt = state.simTimeMs;
            next.queueWaitingTime = next.processingStartedAt - next.queuedAt;
            next.processingTime = state.config.procTime;
            next.processingCompletedAt = state.simTimeMs + next.processingTime;
            state.queueWaits.push(next.queueWaitingTime);
            state.events.queueWaits.push({ t: state.simTimeMs, wait: next.queueWaitingTime });
            server.processing.push(next);
          }
        }
        // 5. Response reaches client
        else if (req.status === "to-client" && state.simTimeMs >= req.responseReceivedAt) {
          req.status = "success";
          req.totalLatency = req.responseReceivedAt - req.createdAt;
          state.counts.successful++;
          state.successLatencies.push(req.totalLatency);
          if (state.successLatencies.length > 2000) state.successLatencies.shift();
          state.events.successes.push(state.simTimeMs);
          const server = state.servers.find(s => s.id === req.assignedServerId);
          if (server) {
            server.completed++;
            server.completedTimestamps.push(state.simTimeMs);
          }
          state.inFlight = state.inFlight.filter(r => r !== req);
        }
      }

      // Trim rolling 5s event windows
      const cutoff = state.simTimeMs - 5000;
      while (state.events.arrivals.length && state.events.arrivals[0] < cutoff) state.events.arrivals.shift();
      while (state.events.successes.length && state.events.successes[0] < cutoff) state.events.successes.shift();
      while (state.events.failures.length && state.events.failures[0] < cutoff) state.events.failures.shift();
      while (state.events.queueWaits.length && state.events.queueWaits[0].t < cutoff) state.events.queueWaits.shift();
      for (const s of state.servers) {
        while (s.completedTimestamps.length && s.completedTimestamps[0] < cutoff) s.completedTimestamps.shift();
      }

      // Record chart history every 250ms simulated
      if (state.simTimeMs - state.lastHistoryMs >= 250) {
        state.lastHistoryMs = state.simTimeMs;
        const m = computeMetrics();
        state.history.push({
          t: state.simTimeMs / 1000,
          arrival: m.observedArrival,
          throughput: m.currentThroughput,
          avgLat: m.avgLatVal,
          p95Lat: m.p95Val,
          queue: m.totalQueue,
          util: m.actualUtil,
          success: state.counts.successful,
          failed: state.counts.failed,
          queueWait: m.avgQueueWaitVal
        });
        if (state.history.length > 120) state.history.shift();
      }
    }
  }

  function nearestRankPercentile(arr, p) {
    if (!arr.length) return null;
    const sorted = arr.slice().sort((a, b) => a - b);
    const rank = Math.ceil((p / 100) * sorted.length);
    return sorted[Math.max(0, rank - 1)];
  }

  function computeMetrics() {
    const elapsedSec = state.simTimeMs / 1000;
    const windowSec = Math.min(5, Math.max(0.001, elapsedSec));
    const totalQueue = state.servers.reduce((sum, s) => sum + s.queue.length, 0);
    const totalProcessing = state.servers.reduce((sum, s) => sum + s.processing.length, 0);
    const enabledCount = getEligibleServers().length;
    const totalSlots = state.servers.length * state.config.slots;
    const capacityPerSlot = 1000 / state.config.procTime;
    const theoreticalCap = enabledCount * state.config.slots * capacityPerSlot;
    const offeredLoadRatio = theoreticalCap > 0 ? state.config.arrivalRate / theoreticalCap : Infinity;

    const totalBusyMs = state.servers.reduce((sum, s) => sum + s.busySlotTimeMs, 0);
    const totalAvailMs = totalSlots * state.simTimeMs;
    const actualUtil = totalAvailMs > 0 ? Math.min(100, (totalBusyMs / totalAvailMs) * 100) : 0;

    const completedTotal = state.counts.successful + state.counts.failed;
    const failureRate = completedTotal > 0 ? (state.counts.failed / completedTotal) * 100 : null;

    const avgLatVal = state.successLatencies.length
      ? state.successLatencies.reduce((a, b) => a + b, 0) / state.successLatencies.length
      : null;
    const minLat = state.successLatencies.length ? Math.min(...state.successLatencies) : null;
    const maxLat = state.successLatencies.length ? Math.max(...state.successLatencies) : null;
    const avgQueueWaitVal = state.queueWaits.length
      ? state.queueWaits.reduce((a, b) => a + b, 0) / state.queueWaits.length
      : null;

    return {
      elapsedSec,
      totalQueue,
      totalProcessing,
      theoreticalCap,
      offeredLoadRatio,
      actualUtil,
      failureRate,
      observedArrival: elapsedSec > 0 ? state.events.arrivals.length / windowSec : 0,
      currentThroughput: elapsedSec > 0 ? state.events.successes.length / windowSec : 0,
      avgThroughput: elapsedSec > 0 ? state.counts.successful / elapsedSec : null,
      avgLatVal,
      minLat,
      maxLat,
      p50: nearestRankPercentile(state.successLatencies, 50),
      p90: nearestRankPercentile(state.successLatencies, 90),
      p95Val: nearestRankPercentile(state.successLatencies, 95),
      p99: nearestRankPercentile(state.successLatencies, 99),
      avgQueueWaitVal
    };
  }

  function fmt(v, unit = "", digits = 2) {
    if (v === null || v === undefined || !Number.isFinite(v)) return "N/A";
    return `${v.toFixed(digits)}${unit}`;
  }

  // --- Rendering ---
  function renderMetrics() {
    const m = computeMetrics();
    const cards = [
      ["Total generated requests", state.counts.generated],
      ["Successful requests", state.counts.successful],
      ["Failed requests (Rej / Timeout)", `${state.counts.failed} (${state.counts.rejected} / ${state.counts.timedOut})`],
      ["In-flight requests", state.inFlight.length],
      ["Queued requests", m.totalQueue],
      ["Currently processing requests", m.totalProcessing],
      ["Configured arrival rate", `${state.config.arrivalRate} RPS`],
      ["Observed arrival rate (5s)", fmt(m.observedArrival, " RPS", 1)],
      ["Current successful throughput", fmt(m.currentThroughput, " RPS", 1)],
      ["Average successful throughput", fmt(m.avgThroughput, " RPS", 2)],
      ["Current failure rate", fmt(m.failureRate, "%", 2)],
      ["Average latency", fmt(m.avgLatVal, " ms", 1)],
      ["Minimum latency", fmt(m.minLat, " ms", 1)],
      ["Maximum latency", fmt(m.maxLat, " ms", 1)],
      ["P50 latency", fmt(m.p50, " ms", 1)],
      ["P90 latency", fmt(m.p90, " ms", 1)],
      ["P95 latency", fmt(m.p95Val, " ms", 1)],
      ["P99 latency", fmt(m.p99, " ms", 1)],
      ["Average queue waiting time", fmt(m.avgQueueWaitVal, " ms", 1)],
      ["Actual processing utilization", fmt(m.actualUtil, "%", 1)],
      ["Theoretical processing capacity", fmt(m.theoreticalCap, " RPS", 1)],
      ["Offered load ratio", Number.isFinite(m.offeredLoadRatio) ? `${(m.offeredLoadRatio * 100).toFixed(1)}%` : "N/A"],
      ["Elapsed simulation time", fmt(m.elapsedSec, " s", 2)]
    ];

    document.getElementById("metricsGrid").innerHTML = cards
      .map(([label, val]) => `<div class="metric-card"><span>${label}</span><strong>${val}</strong></div>`)
      .join("");

    document.getElementById("clockBadge").textContent =
      `Simulated Time: ${m.elapsedSec.toFixed(2)} s | Speed: ${state.config.speed}x`;

    // Status Box
    const ratioPct = Number.isFinite(m.offeredLoadRatio) ? m.offeredLoadRatio * 100 : 999;
    const box = document.getElementById("statusLoadBox");
    box.className = "status-box";
    let label = "Normal load";
    if (ratioPct > 100) { box.classList.add("overload"); label = "Offered load exceeds capacity"; }
    else if (ratioPct >= 90) { box.classList.add("near"); label = "Near capacity"; }
    else if (ratioPct >= 70) { box.classList.add("moderate"); label = "Moderate load"; }
    else { box.classList.add("normal"); }
    document.getElementById("statusLoadText").textContent = `${label} (${Number.isFinite(m.offeredLoadRatio) ? ratioPct.toFixed(1) + "%" : "N/A"})`;

    const growth = m.totalQueue > state.lastQueueLen ? "Growing" : m.totalQueue < state.lastQueueLen ? "Draining" : "Stable";
    state.lastQueueLen = m.totalQueue;
    document.getElementById("statusQueueGrowth").textContent = growth;
    document.getElementById("statusActualUtil").textContent = fmt(m.actualUtil, "%", 1);
    document.getElementById("statusFailures").textContent = state.counts.failed;
    const sumCheck = state.counts.successful + state.counts.failed + state.inFlight.length;
    document.getElementById("statusInvariant").textContent =
      sumCheck === state.counts.generated ? `OK (${sumCheck} = ${state.counts.generated})` : `ERR`;
  }

  function renderServers() {
    const windowSec = Math.min(5, Math.max(0.001, state.simTimeMs / 1000));
    const capPerServer = state.config.slots * (1000 / state.config.procTime);
    const grid = document.getElementById("serversGrid");
    document.getElementById("serverSummaryText").textContent =
      `${getEligibleServers().length} enabled / ${state.servers.length} total server(s)`;

    grid.innerHTML = state.servers.map(s => {
      const slotsHtml = Array.from({ length: state.config.slots }, (_, idx) =>
        `<span class="slot-block ${idx < s.processing.length ? "busy" : ""}"></span>`
      ).join("");
      const qCount = Math.min(20, s.queue.length);
      const qHtml = Array.from({ length: qCount }, () => `<span class="queue-block"></span>`).join("") +
        (s.queue.length > 20 ? ` <span class="muted-text">+${s.queue.length - 20}</span>` : "");
      const avgUtil = state.simTimeMs > 0
        ? Math.min(100, (s.busySlotTimeMs / (state.config.slots * state.simTimeMs)) * 100)
        : 0;
      const curTp = state.simTimeMs > 0 ? s.completedTimestamps.length / windowSec : 0;

      return `
        <div class="server-card ${s.enabled ? "" : "draining"}">
          <div class="server-head">
            <strong>Server-${s.id}</strong>
            <div>
              <span class="server-badge ${s.enabled ? "active" : "draining"}">${s.enabled ? "Active" : "Draining"}</span>
              <button class="btn btn-outline btn-sm" data-toggle-srv="${s.id}">${s.enabled ? "Disable" : "Enable"}</button>
            </div>
          </div>
          <div class="muted-text">Processing Slots (${s.processing.length}/${state.config.slots})</div>
          <div class="slots-row">${slotsHtml}</div>
          <div class="muted-text">Queue (${s.queue.length}/${state.config.maxQueue})</div>
          <div class="queue-row">${qHtml || '<span class="muted-text">Empty</span>'}</div>
          <div class="server-stats">
            <span>Busy: <strong>${s.processing.length}</strong></span>
            <span>Available: <strong>${Math.max(0, state.config.slots - s.processing.length)}</strong></span>
            <span>Assigned: <strong>${s.assigned}</strong></span>
            <span>Completed: <strong>${s.completed}</strong></span>
            <span>Failed: <strong>${s.failed}</strong></span>
            <span>Throughput: <strong>${curTp.toFixed(1)} RPS</strong></span>
            <span>Avg Util: <strong>${avgUtil.toFixed(1)}%</strong></span>
            <span>Capacity: <strong>${capPerServer.toFixed(1)} RPS</strong></span>
          </div>
        </div>
      `;
    }).join("");

    grid.querySelectorAll("[data-toggle-srv]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = Number(btn.getAttribute("data-toggle-srv"));
        const srv = state.servers.find(x => x.id === id);
        if (srv) srv.enabled = !srv.enabled;
        renderServers();
      });
    });
  }

  function renderArchitectureCanvas() {
    const canvas = document.getElementById("archCanvas");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const nodes = [
      { x: 60, label: "Client" },
      { x: 240, label: "Req Net" },
      { x: 420, label: "Load Balancer" },
      { x: 610, label: "Queues/Slots" },
      { x: 780, label: "Res Net" },
      { x: 910, label: "Client" }
    ];

    ctx.strokeStyle = "#475569";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(nodes[0].x, h / 2);
    ctx.lineTo(nodes[5].x, h / 2);
    ctx.stroke();

    for (const n of nodes) {
      ctx.fillStyle = "#1e293b";
      ctx.strokeStyle = "#64748b";
      ctx.fillRect(n.x - 36, h / 2 - 26, 72, 52);
      ctx.strokeRect(n.x - 36, h / 2 - 26, 72, 52);
    }

    // Draw sampled particles
    const sample = state.inFlight.slice(-60);
    for (let i = 0; i < sample.length; i++) {
      const r = sample[i];
      let x = 60;
      let color = "#3b82f6";
      const yOffset = ((i % 5) - 2) * 14;
      if (r.status === "to-lb") {
        const p = Math.min(1, Math.max(0, (state.simTimeMs - r.createdAt) / Math.max(1, state.config.reqNet)));
        x = 60 + p * 360;
        color = "#3b82f6";
      } else if (r.status === "queued") {
        x = 570 + ((i % 3) * 8);
        color = "#f97316";
      } else if (r.status === "processing") {
        x = 620 + ((i % 3) * 8);
        color = "#a855f7";
      } else if (r.status === "to-client") {
        const p = Math.min(1, Math.max(0, (state.simTimeMs - r.processingCompletedAt) / Math.max(1, state.config.resNet)));
        x = 610 + p * 300;
        color = "#22c55e";
      }
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(x, h / 2 + yOffset, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function drawLineChart(canvasId, seriesList, yUnit = "") {
    const canvas = document.getElementById(canvasId);
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const padL = 48, padR = 16, padT = 22, padB = 26;
    const data = state.history;
    if (data.length < 2) {
      ctx.fillStyle = "#94a3b8";
      ctx.font = "12px sans-serif";
      ctx.fillText("Waiting for simulation data...", w / 2 - 80, h / 2);
      return;
    }

    let maxY = 1;
    for (const s of seriesList) {
      for (const pt of data) {
        const v = pt[s.key];
        if (v !== null && v > maxY) maxY = v;
      }
    }
    maxY *= 1.15;

    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.lineTo(w - padR, h - padB);
    ctx.stroke();

    ctx.fillStyle = "#94a3b8";
    ctx.font = "11px monospace";
    ctx.fillText(`${maxY.toFixed(0)}${yUnit}`, 4, padT + 4);
    ctx.fillText(`0${yUnit}`, 4, h - padB);
    ctx.fillText(`${data[0].t.toFixed(1)}s`, padL, h - 8);
    ctx.fillText(`${data[data.length - 1].t.toFixed(1)}s`, w - padR - 36, h - 8);

    seriesList.forEach((s, idx) => {
      ctx.strokeStyle = s.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      let started = false;
      data.forEach((pt, i) => {
        const v = pt[s.key];
        if (v === null || !Number.isFinite(v)) return;
        const x = padL + (i / (data.length - 1)) * (w - padL - padR);
        const y = h - padB - (v / maxY) * (h - padT - padB);
        if (!started) { ctx.moveTo(x, y); started = true; }
        else ctx.lineTo(x, y);
      });
      ctx.stroke();

      ctx.fillStyle = s.color;
      ctx.fillText(`■ ${s.label}`, padL + idx * 140, 14);
    });
  }

  function drawPerServerChart() {
    const canvas = document.getElementById("chartPerServer");
    const ctx = canvas.getContext("2d");
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const maxV = Math.max(1, ...state.servers.map(s => s.completed));
    const barW = Math.min(60, (w - 80) / Math.max(1, state.servers.length) - 10);
    state.servers.forEach((s, i) => {
      const x = 50 + i * (barW + 12);
      const bh = (s.completed / maxV) * (h - 60);
      ctx.fillStyle = "#3b82f6";
      ctx.fillRect(x, h - 30 - bh, barW, bh);
      ctx.fillStyle = "#94a3b8";
      ctx.font = "11px monospace";
      ctx.fillText(`S-${s.id}`, x + 4, h - 12);
      ctx.fillText(`${s.completed}`, x + 4, h - 35 - bh);
    });
  }

  function renderCharts() {
    drawLineChart("chartArrivalThroughput", [
      { key: "arrival", label: "Arrival RPS", color: "#3b82f6" },
      { key: "throughput", label: "Throughput RPS", color: "#22c55e" }
    ]);
    drawLineChart("chartLatency", [
      { key: "avgLat", label: "Avg Latency", color: "#a855f7" },
      { key: "p95Lat", label: "P95 Latency", color: "#f97316" }
    ], "ms");
    drawLineChart("chartQueue", [{ key: "queue", label: "Total Queue", color: "#f59e0b" }]);
    drawLineChart("chartUtilization", [{ key: "util", label: "Utilization %", color: "#22c55e" }], "%");
    drawLineChart("chartSuccessFail", [
      { key: "success", label: "Successful", color: "#22c55e" },
      { key: "failed", label: "Failed", color: "#ef4444" }
    ]);
    drawPerServerChart();
    drawLineChart("chartQueueWait", [{ key: "queueWait", label: "Avg Queue Wait (ms)", color: "#f97316" }], "ms");
  }

  function renderInspector() {
    const tbody = document.getElementById("inspectorTableBody");
    const rows = state.requests.slice().reverse().slice(0, 80);
    if (!rows.length) {
      tbody.innerHTML = `<tr><td colspan="4" class="muted-text">No requests generated yet.</td></tr>`;
      return;
    }
    tbody.innerHTML = rows.map(r => `
      <tr data-req-id="${r.requestId}">
        <td>${r.requestId}</td>
        <td>${r.assignedServerId ? `Server-${r.assignedServerId}` : "-"}</td>
        <td>${r.status}</td>
        <td>${r.totalLatency !== null ? r.totalLatency.toFixed(1) + " ms" : "In flight"}</td>
      </tr>
    `).join("");

    tbody.querySelectorAll("tr[data-req-id]").forEach(tr => {
      tr.addEventListener("click", () => {
        const id = tr.getAttribute("data-req-id");
        const req = state.requests.find(x => x.requestId === id);
        if (!req) return;
        const proc = req.processingTime || 0;
        const total = Math.max(1, req.reqNetDelay + req.queueWaitingTime + proc + req.resNetDelay);
        document.getElementById("inspectorDetail").innerHTML = `
          <h3>${req.requestId}</h3>
          <p><strong>Assigned server:</strong> ${req.assignedServerId ? "Server-" + req.assignedServerId : "N/A"}</p>
          <p><strong>Arrival timestamp:</strong> ${req.createdAt.toFixed(1)} ms</p>
          <p><strong>Request network delay:</strong> ${req.reqNetDelay} ms</p>
          <p><strong>Queue waiting time:</strong> ${req.queueWaitingTime.toFixed(1)} ms</p>
          <p><strong>Processing duration:</strong> ${proc} ms</p>
          <p><strong>Response network delay:</strong> ${req.resNetDelay} ms</p>
          <p><strong>Total latency:</strong> ${req.totalLatency !== null ? req.totalLatency.toFixed(1) + " ms" : "N/A"}</p>
          <p><strong>Final status:</strong> ${req.status}</p>
          ${req.failureReason ? `<p><strong>Failure reason:</strong> ${req.failureReason}</p>` : ""}
          <div class="timeline-bar">
            <div style="width:${(req.reqNetDelay / total) * 100}%;background:#3b82f6" title="Req Net"></div>
            <div style="width:${(req.queueWaitingTime / total) * 100}%;background:#f97316" title="Queue"></div>
            <div style="width:${(proc / total) * 100}%;background:#a855f7" title="Processing"></div>
            <div style="width:${(req.resNetDelay / total) * 100}%;background:#22c55e" title="Res Net"></div>
          </div>
          <p class="muted-text">Blue: Request network | Orange: Queue waiting | Purple: Processing | Green: Response network</p>
        `;
      });
    });
  }

  function updateCalculator() {
    const servers = Math.max(1, Number(document.getElementById("calcServers").value) || 1);
    const slots = Math.max(1, Number(document.getElementById("calcSlots").value) || 1);
    const procTime = Math.max(1, Number(document.getElementById("calcProcTime").value) || 1);
    const arrival = Math.max(0, Number(document.getElementById("calcArrivalRate").value) || 0);
    const reqNet = Math.max(0, Number(document.getElementById("calcReqNet").value) || 0);
    const resNet = Math.max(0, Number(document.getElementById("calcResNet").value) || 0);
    const qWait = Math.max(0, Number(document.getElementById("calcQueueWait").value) || 0);

    const capPerSlot = 1000 / procTime;
    const capPerServer = slots * capPerSlot;
    const totalCap = servers * capPerServer;
    const offeredLoad = totalCap > 0 ? arrival / totalCap : 0;
    const estLatency = reqNet + qWait + procTime + resNet;
    const backlogGrowth = arrival > totalCap ? arrival - totalCap : 0;

    document.getElementById("calcOutput").textContent =
`Capacity Per Slot = 1000 / ${procTime} = ${capPerSlot.toFixed(2)} RPS
Server Capacity = ${slots} × ${capPerSlot.toFixed(2)} = ${capPerServer.toFixed(2)} RPS
Total Theoretical Capacity = ${servers} × ${capPerServer.toFixed(2)} = ${totalCap.toFixed(2)} RPS
Offered Load Ratio = ${arrival} / ${totalCap.toFixed(2)} = ${offeredLoad.toFixed(2)} (${(offeredLoad * 100).toFixed(1)}%)
Estimated Latency = ${reqNet} + ${qWait} + ${procTime} + ${resNet} = ${estLatency.toFixed(2)} ms
Expected Backlog Growth (if Arrival > Capacity, no reject/timeout) = ${backlogGrowth.toFixed(2)} RPS`;
  }

  function loop(ts) {
    if (state.lastRealTs === null) state.lastRealTs = ts;
    const realDtMs = Math.min(100, ts - state.lastRealTs);
    state.lastRealTs = ts;

    if (state.running && !state.paused) {
      stepSimulation(realDtMs * state.config.speed);
    }

    renderMetrics();
    renderServers();
    renderArchitectureCanvas();
    if (document.getElementById("tab-analytics").classList.contains("active")) {
      renderCharts();
    }
    requestAnimationFrame(loop);
  }

  function resetSimulation() {
    state.running = false;
    state.paused = false;
    state.simTimeMs = 0;
    state.arrivalAccumMs = 0;
    state.nextReqId = 1;
    state.rrIndex = 0;
    state.spikeRemainingMs = 0;
    state.servers = [];
    syncServerCount(state.config.serverCount);
    state.requests = [];
    state.inFlight = [];
    state.successLatencies = [];
    state.queueWaits = [];
    state.counts = { generated: 0, successful: 0, failed: 0, rejected: 0, timedOut: 0 };
    state.events = { arrivals: [], successes: [], failures: [], queueWaits: [] };
    state.history = [];
    state.lastHistoryMs = 0;
    state.lastQueueLen = 0;

    document.getElementById("btnStart").disabled = false;
    document.getElementById("btnPause").disabled = true;
    document.getElementById("btnResume").disabled = true;
    renderMetrics();
    renderServers();
    renderArchitectureCanvas();
    renderCharts();
    renderInspector();
  }

  function bindControls() {
    const bindRange = (id, key, labelId, suffix) => {
      const el = document.getElementById(id);
      el.addEventListener("input", () => {
        const val = Number(el.value);
        state.config[key] = val;
        document.getElementById(labelId).textContent = `${val}${suffix}`;
        if (key === "serverCount") syncServerCount(val);
      });
    };

    bindRange("ctrlArrivalRate", "arrivalRate", "valArrivalRate", " RPS");
    bindRange("ctrlServerCount", "serverCount", "valServerCount", "");
    bindRange("ctrlSlots", "slots", "valSlots", "");
    bindRange("ctrlProcTime", "procTime", "valProcTime", " ms");
    bindRange("ctrlReqNet", "reqNet", "valReqNet", " ms");
    bindRange("ctrlResNet", "resNet", "valResNet", " ms");
    bindRange("ctrlMaxQueue", "maxQueue", "valMaxQueue", "");
    bindRange("ctrlTimeout", "timeout", "valTimeout", " ms");
    bindRange("ctrlSpeed", "speed", "valSpeed", "x");

    document.getElementById("ctrlAlgorithm").addEventListener("change", e => {
      state.config.algorithm = e.target.value;
    });

    document.getElementById("btnStart").addEventListener("click", () => {
      state.running = true;
      state.paused = false;
      document.getElementById("btnStart").disabled = true;
      document.getElementById("btnPause").disabled = false;
      document.getElementById("btnResume").disabled = true;
    });

    document.getElementById("btnPause").addEventListener("click", () => {
      state.paused = true;
      document.getElementById("btnPause").disabled = true;
      document.getElementById("btnResume").disabled = false;
    });

    document.getElementById("btnResume").addEventListener("click", () => {
      state.paused = false;
      document.getElementById("btnPause").disabled = false;
      document.getElementById("btnResume").disabled = true;
    });

    document.getElementById("btnReset").addEventListener("click", resetSimulation);

    document.getElementById("btnSingle").addEventListener("click", () => {
      generateRequest();
      if (!state.running) { state.running = true; state.paused = false; }
    });

    document.getElementById("btnBurst").addEventListener("click", () => {
      for (let i = 0; i < 25; i++) generateRequest();
      if (!state.running) { state.running = true; state.paused = false; }
    });

    document.getElementById("btnAddServer").addEventListener("click", () => {
      if (state.config.serverCount < 10) {
        state.config.serverCount++;
        document.getElementById("ctrlServerCount").value = state.config.serverCount;
        document.getElementById("valServerCount").textContent = state.config.serverCount;
        syncServerCount(state.config.serverCount);
      }
    });

    document.getElementById("btnRemoveServer").addEventListener("click", () => {
      if (state.config.serverCount > 1) {
        state.config.serverCount--;
        document.getElementById("ctrlServerCount").value = state.config.serverCount;
        document.getElementById("valServerCount").textContent = state.config.serverCount;
        syncServerCount(state.config.serverCount);
      }
    });

    document.getElementById("btnRefreshInspector").addEventListener("click", renderInspector);

    document.querySelectorAll(".tab-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        document.querySelectorAll(".tab-btn").forEach(b => b.classList.remove("active"));
        document.querySelectorAll(".tab-panel").forEach(p => p.classList.remove("active"));
        btn.classList.add("active");
        document.getElementById(`tab-${btn.dataset.tab}`).classList.add("active");
        if (btn.dataset.tab === "inspector") renderInspector();
        if (btn.dataset.tab === "analytics") renderCharts();
      });
    });

    document.getElementById("themeToggle").addEventListener("click", () => {
      const root = document.documentElement;
      const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      root.setAttribute("data-theme", next);
      document.getElementById("themeToggle").textContent = next === "dark" ? "Light Mode" : "Dark Mode";
    });

    ["calcServers", "calcSlots", "calcProcTime", "calcArrivalRate", "calcReqNet", "calcResNet", "calcQueueWait"].forEach(id => {
      document.getElementById(id).addEventListener("input", updateCalculator);
    });

    // Build Scenarios
    const list = document.getElementById("scenarioList");
    SCENARIOS.forEach(sc => {
      const b = document.createElement("button");
      b.className = "scenario-btn";
      b.innerHTML = `<strong>${sc.name}</strong>`;
      b.addEventListener("click", () => {
        Object.assign(state.config, sc.config);
        document.getElementById("ctrlArrivalRate").value = state.config.arrivalRate;
        document.getElementById("valArrivalRate").textContent = `${state.config.arrivalRate} RPS`;
        document.getElementById("ctrlServerCount").value = state.config.serverCount;
        document.getElementById("valServerCount").textContent = state.config.serverCount;
        document.getElementById("ctrlSlots").value = state.config.slots;
        document.getElementById("valSlots").textContent = state.config.slots;
        document.getElementById("ctrlProcTime").value = state.config.procTime;
        document.getElementById("valProcTime").textContent = `${state.config.procTime} ms`;
        document.getElementById("ctrlReqNet").value = state.config.reqNet;
        document.getElementById("valReqNet").textContent = `${state.config.reqNet} ms`;
        document.getElementById("ctrlResNet").value = state.config.resNet;
        document.getElementById("valResNet").textContent = `${state.config.resNet} ms`;
        resetSimulation();
        if (sc.spike) {
          state.config.arrivalRate = sc.spike.spikeRate;
          state.normalRateAfterSpike = sc.spike.normalRate;
          state.spikeRemainingMs = sc.spike.durationMs;
          document.getElementById("ctrlArrivalRate").value = sc.spike.spikeRate;
          document.getElementById("valArrivalRate").textContent = `${sc.spike.spikeRate} RPS`;
        }
        document.getElementById("activeScenarioBanner").innerHTML = `<strong>${sc.name}:</strong> ${sc.description}`;
      });
      list.appendChild(b);
    });
  }

  // Init
  syncServerCount(state.config.serverCount);
  bindControls();
  updateCalculator();
  resetSimulation();
  requestAnimationFrame(loop);
})();
