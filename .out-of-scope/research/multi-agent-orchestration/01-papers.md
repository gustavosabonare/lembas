# Academic literature

Survey of papers on multi-agent LLM orchestration and on validation / self-correction loops. arXiv links were checked on 2026-12-10 via the arXiv API or the abstract page (title and date matched). For 2026 papers only the abstracts were checked.

## 1. Orchestration topologies

### A. Centralized orchestrator-worker (manager with tools or subagents)

- [HuggingGPT](https://arxiv.org/abs/2303.17580) (2023): one LLM controller plans and dispatches subtasks to expert models.
- [AutoGen](https://arxiv.org/abs/2308.08155) (2023): conversable agents; group chat with a manager.
- [Magentic-One](https://arxiv.org/abs/2411.04468) (2024): an Orchestrator keeps a task ledger and a progress ledger and directs WebSurfer, FileSurfer, Coder and Terminal agents.
- [OWL / Workforce](https://arxiv.org/abs/2505.23885) (2025): planner and coordinator over workers; planner trained with RL.
- [Lemon Agent](https://arxiv.org/abs/2602.07092) (2026) and [Verified Multi-Agent Orchestration (VMAO)](https://arxiv.org/abs/2603.11445) (2026): plan, execute, verify, replan over a DAG of sub-questions.
- [Multi-Agent Collaboration via Evolving Orchestration](https://arxiv.org/abs/2505.19591) (2025): a "puppeteer" orchestrator trained with RL to pick which agent acts next.
- [Code as Orchestration](https://arxiv.org/abs/2612.03504) (2026): orchestration written as executable scripts, revised from execution feedback.
- Industry, not a paper: [Anthropic, multi-agent research system](https://www.anthropic.com/engineering/built-multi-agent-research-system) (2025). A lead agent spawns subagents; multi-agent runs used about 15x the tokens of a chat.

### B. Hierarchical (recursive version of A)

- [TalkHier](https://arxiv.org/abs/2502.11098) (2025)
- [Multi²](https://arxiv.org/abs/2606.03698) (2026)
- [HTN-Orchestrate](https://arxiv.org/abs/2610.22195) (2026): hierarchical task networks with local orchestrators.
- [FRACTAL](https://arxiv.org/abs/2610.22561) (2026): seen in search results only, not API-checked.
- [ReMA](https://arxiv.org/abs/2503.09501) (2025): high-level meta-thinking agent plus low-level reasoning agent, trained with multi-agent RL.

### C. Pipeline / SOP / role-play

- [CAMEL](https://arxiv.org/abs/2303.17760) (2023): two agents role-playing.
- [MetaGPT](https://arxiv.org/abs/2308.00352) (2023): standard operating procedures with structured artifacts passed between roles.
- [ChatDev](https://arxiv.org/abs/2307.07924) (2023): waterfall-style "chat chain".
- [AgentCoder](https://arxiv.org/abs/2312.13010) (2023): programmer, test designer and test executor agents.
- [AgentVerse](https://arxiv.org/abs/2308.10848) (2023): recruit, decide, execute, evaluate.
- [Chain-of-Agents](https://arxiv.org/abs/2406.02818) (2024): sequential workers over long context, then a manager.
- [Agentless](https://arxiv.org/abs/2407.01489) (2024): fixed three-phase pipeline (localize, repair, validate). A strong counterexample to free-form agents.

### D. Peer / debate / decentralized

- [Multiagent Debate](https://arxiv.org/abs/2305.14325) (Du et al., 2023)
- [MAD / divergent thinking](https://arxiv.org/abs/2305.19118) (2023)
- [ChatEval](https://arxiv.org/abs/2308.07201) (2023)
- [ReConcile](https://arxiv.org/abs/2309.13007) (2023): round table of different LLMs.
- [DyLAN](https://arxiv.org/abs/2310.02170) (2023)
- [AgentNet](https://arxiv.org/abs/2504.00587) (2025): decentralized and evolutionary.
- Debate for oversight: [AI safety via debate](https://arxiv.org/abs/1805.00899) (2018), [Debating with More Persuasive LLMs](https://arxiv.org/abs/2402.06782) (2024).

### E. Ensemble / layered aggregation

- [Self-Consistency](https://arxiv.org/abs/2203.11171) (2022)
- [More Agents Is All You Need](https://arxiv.org/abs/2402.05120) (2024): sample and vote; accuracy grows with the number of agents.
- [Mixture-of-Agents](https://arxiv.org/abs/2406.04692) (2024): layers of proposers feeding aggregators.
- [Rethinking MoA / Self-MoA](https://arxiv.org/abs/2502.00674) (2025): one top model aggregating its own samples beats mixed-model MoA by 6.6% on AlpacaEval 2.0. Output quality matters more than diversity.

### F. Graph / swarm with learned topology

- [GPTSwarm](https://arxiv.org/abs/2402.16823) (2024): agents as optimizable graphs.
- [MacNet](https://arxiv.org/abs/2406.07155) (2024): DAG topologies scaled past 1,000 agents; irregular topologies did better.
- [Sparse communication topology for MAD](https://arxiv.org/abs/2406.11776) (2024)
- [AgentPrune](https://arxiv.org/abs/2410.02506) (2024): prunes communication edges to cut tokens.
- [G-Designer](https://arxiv.org/abs/2410.11782) (2024): a GNN generates the topology.
- [MasRouter](https://arxiv.org/abs/2502.11133) (2025)
- [AdaptOrch](https://arxiv.org/abs/2602.16873) (2026): picks the topology per task.

### G. Auto-designed systems (meta-agents and search)

- [ADAS / Meta Agent Search](https://arxiv.org/abs/2408.08435) (2024)
- [AgentSquare](https://arxiv.org/abs/2410.06153) (2024)
- [AFlow](https://arxiv.org/abs/2410.10762) (2024): MCTS over code workflows.
- [MaAS](https://arxiv.org/abs/2502.04180) (2025): agentic supernet that samples a system per query.
- [MASS](https://arxiv.org/abs/2502.02533) (2025): optimizes prompts and topology together.
- [MAS-GPT](https://arxiv.org/abs/2503.03686) (2025), [FlowReasoner](https://arxiv.org/abs/2504.15257) (2025), [MAS-ZERO](https://arxiv.org/abs/2505.14996) (2025), [MetaAgent (finite-state machine)](https://arxiv.org/abs/2507.22606) (2025), [MAS²](https://arxiv.org/abs/2509.24323) (2025), [EvoMAS](https://arxiv.org/abs/2605.08769) (2026), [MetaAgent-X](https://arxiv.org/abs/2605.14212) (2026).

### H. Jointly trained multi-agent systems

- [Multiagent Finetuning](https://arxiv.org/abs/2501.05707) (2025)
- [MALT](https://arxiv.org/abs/2412.01928) (2024): generator, verifier and refiner roles.
- [MAGRPO](https://arxiv.org/abs/2508.04652) (2025): cooperative multi-agent RL as a Dec-POMDP.

### Surveys and protocols

- [Guo et al. survey](https://arxiv.org/abs/2402.01680) (2024)
- [Collaboration Mechanisms survey](https://arxiv.org/abs/2501.06322) (2025): centralized, decentralized, hierarchical.
- [AI Agent Protocols survey](https://arxiv.org/abs/2504.16736) (2025)
- [MCP/ACP/A2A/ANP survey](https://arxiv.org/abs/2505.02279) (2025)
- [AI Agent Systems survey](https://arxiv.org/abs/2601.01743) (2026)
- [Beyond Individual Intelligence](https://arxiv.org/abs/2605.14892) (2026): collaboration, failure attribution, self-evolution.
- [MAD Strategies survey](https://arxiv.org/abs/2607.26212) (2026)

## 2. Validation and self-correction loops

### 1. Intrinsic self-reflection (same model, no outside signal)

Papers: [Self-Refine](https://arxiv.org/abs/2303.17651) (2023), [Reflexion](https://arxiv.org/abs/2303.11366) (2023), [Chain-of-Verification](https://arxiv.org/abs/2309.11495) (2023).

Evidence: **weak.**
- [LLMs Cannot Self-Correct Reasoning Yet](https://arxiv.org/abs/2310.01798) (2023): without oracle labels, performance often drops. Some earlier gains relied on ground-truth stopping signals.
- [GPT-4 Doesn't Know It's Wrong](https://arxiv.org/abs/2310.12397), [Self-critiquing plans](https://arxiv.org/abs/2310.08118), [Self-Verification Limitations](https://arxiv.org/abs/2402.08115) (2023-24): self-critique hurts on planning and puzzles; a sound external verifier helps.
- [Critical survey (Kamoi et al.)](https://arxiv.org/abs/2406.01297) (2024): self-correction works with reliable external feedback or fine-tuning, rarely from prompting alone.
- [Self-Correction Bench](https://arxiv.org/abs/2507.02778) (2025): "blind spot". Models fix an error when it appears in external input but fail on the same error in their own output 64.5% of the time.
- [CorrectBench](https://arxiv.org/abs/2510.16062) (2025), [Self-Correction as Feedback Control](https://arxiv.org/abs/2604.22273) (2026): whether iterating helps depends on the model; a verify-first step stabilizes it.
- Chain-of-Verification is a partial exception for factual hallucination, because it splits verification into independent questions.

### 2. Self-correction made to work through training

- [SCoRe](https://arxiv.org/abs/2409.12917) (2024): multi-turn RL produces real intrinsic self-correction.
- [PAG](https://arxiv.org/abs/2506.10406), [ReVISE](https://arxiv.org/abs/2502.14565), [Double-Checker](https://arxiv.org/abs/2506.21285) (2025).
- Caveat: [Can Aha Moments Be Fake?](https://arxiv.org/abs/2510.24941) (2025): many self-verification steps in reasoning traces do not affect the answer.

### 3. External tool or environment feedback

Papers: [ReAct](https://arxiv.org/abs/2210.03629) (2022), [CRITIC](https://arxiv.org/abs/2305.11738) (2023), [Self-Debug](https://arxiv.org/abs/2304.05128) (2023), [LATS](https://arxiv.org/abs/2310.04406) (2023), [SWE-agent](https://arxiv.org/abs/2405.15793) (2024; the agent-computer interface matters a lot), AgentCoder. Survey: [Automatically Correcting LLMs](https://arxiv.org/abs/2308.03188) (2023).

Evidence: **consistently the most reliable loop**, because the signal comes from outside the model.

### 4. Separate critic or reviewer agent

- [CriticGPT](https://arxiv.org/abs/2407.00215) (2024)
- [LLM critics for execution-free code evaluation](https://arxiv.org/abs/2501.16655) (2025)
- [Rethinking Verification in Agent Harnesses](https://arxiv.org/abs/2610.34577) (2026), 17 verification designs across 7 frontier coding models:
  - an independent critic with fresh context gave +5.9 to 9.5 points on Terminal-Bench and +3.9 to 6.6 on SWE-bench Verified, at 1.0-1.25x cost;
  - completion gates gave larger gains but cost much more;
  - instructions and mid-turn reminders gave only modest gains.
- [When Does Verification Pay Off?](https://arxiv.org/abs/2512.02304) (2025), 37 models: cross-family verification beats self-verification; the more similar verifier and solver, the smaller the benefit. Reasoning post-training weakens self-improvement but strengthens cross-family verification.

### 5. Debate and discussion as verification

- Positive: Du et al. on factuality and math; [Khan et al.](https://arxiv.org/abs/2402.06782) on debate helping weaker judges.
- **Mostly negative once baselines are controlled:**
  - [Should we be going MAD?](https://arxiv.org/abs/2311.17371) (2023): sensitive to hyperparameters, not reliably better.
  - [Are Multi-Agent Discussions the Key?](https://arxiv.org/abs/2402.18272) (2024): one agent with strong prompts roughly matches discussion.
  - [Stop Overvaluing MAD](https://arxiv.org/abs/2502.08788) (2025): 5 methods x 9 benchmarks x 4 models; MAD often loses to CoT or Self-Consistency. Model heterogeneity is what helps.
  - [Debate or Vote](https://arxiv.org/abs/2508.17536) (2025): majority voting explains most of the gain.
  - Failure modes: [Talk Isn't Always Cheap](https://arxiv.org/abs/2509.05396) (2025), [Sycophancy in MAD](https://arxiv.org/abs/2509.23055) (2025), [Too Polite to Disagree](https://arxiv.org/abs/2604.02668) (2026).
  - [Cost of Consensus](https://arxiv.org/abs/2605.00914) (2026), 7-8B models: plurality voting discards a correct answer already in the pool up to 32.3 points of the time; debate uses 2.1-3.4x the tokens for equal or lower accuracy than isolated self-correction.
  - Mitigations: [uncertainty-driven RL against debate collapse](https://arxiv.org/abs/2602.07186) (2026), [Conformal Social Choice](https://arxiv.org/abs/2604.07667) (2026).

### 6. Verifiers and reward models (outcome and process)

- [Training Verifiers (GSM8K)](https://arxiv.org/abs/2110.14168) (2021)
- [Let's Verify Step by Step](https://arxiv.org/abs/2305.20050) (2023): process supervision beats outcome supervision.
- [Math-Shepherd](https://arxiv.org/abs/2312.08935) (2023)
- [Generative Verifiers](https://arxiv.org/abs/2408.15240) (2024): verification as next-token prediction, with CoT.
- [Lessons of Developing PRMs](https://arxiv.org/abs/2501.07301) (2025): Monte Carlo step labels are noisy; best-of-N evaluation is biased.
- [ProcessBench](https://arxiv.org/abs/2412.06559) (2024), [ThinkPRM](https://arxiv.org/abs/2504.16828) (2025), [Weaver](https://arxiv.org/abs/2506.18203) (2025; combines weak verifiers).
- Agent-trajectory verifiers: [SWE-RM](https://arxiv.org/abs/2512.21919) (2025), [E-valuator](https://arxiv.org/abs/2512.03109) (2025), [AgentV-RL](https://arxiv.org/abs/2604.16004) (2026).
- [Small LMs need strong verifiers](https://arxiv.org/abs/2404.17140) (2024).

### 7. Sampling and voting with test-time scaling

- Self-Consistency, More Agents.
- [Large Language Monkeys](https://arxiv.org/abs/2407.21787) (2024): coverage grows log-linearly with samples, but selecting the right one is the bottleneck without a verifier.
- [Scaling test-time compute optimally](https://arxiv.org/abs/2408.03314) (2024)
- [Sample, Scrutinize and Scale](https://arxiv.org/abs/2502.01839) (2025)
- [When To Solve, When To Verify](https://arxiv.org/abs/2504.01005) (2025): at modest budgets Self-Consistency is often more compute-efficient than generative verification.
- [Trust but Verify survey](https://arxiv.org/abs/2508.16665) (2025)
- [Tree of Thoughts](https://arxiv.org/abs/2305.10601) (2023)

### 8. LLM-as-a-judge and agent-as-a-judge

- [Judging LLM-as-a-Judge](https://arxiv.org/abs/2306.05685) (2023): over 80% agreement with humans, with position, verbosity and self-enhancement biases.
- [Agent-as-a-Judge](https://arxiv.org/abs/2410.10934) (2024): agentic judges for agent trajectories.
- [Survey on LLM-as-a-Judge](https://arxiv.org/abs/2411.15594) (2024)
- Critiques: [The Silent Judge](https://arxiv.org/abs/2509.26072) (2025), [How to Correctly Report LLM-as-a-Judge](https://arxiv.org/abs/2511.21140) (2025), [Reliability without Validity](https://arxiv.org/abs/2606.19544) (2026; exact-match agreement overstates how well judges discriminate).

## 3. Key empirical findings and controversies

1. **Self-correction needs an outside signal.** Tools, tests, execution or a verifier from a different model family work. Same-model reflection by prompting alone is unreliable. RL training (SCoRe, PAG) can change this, but long "wait, let me check" traces do not guarantee real verification.
2. **Independence matters more than agent count.** Fresh context, different model family, heterogeneous debaters, decomposed independent checks. Homogeneous peers conform.
3. **Many multi-agent gains disappear at equal compute.**
   - [Single agents match or beat MAS at equal thinking-token budgets](https://arxiv.org/abs/2604.02460) (2026), on multi-hop reasoning.
   - [OneFlow](https://arxiv.org/abs/2601.12307) (2026): one LLM simulating a homogeneous workflow matches it, cheaper thanks to KV-cache reuse.
   - [At Equal Inference Cost...](https://arxiv.org/abs/2609.04217) (2026): a Planner-Executor-Critic team was not significantly better than a single evolved executor (0.769 vs 0.754, p=0.80) at 1.8x the calls.
   - [The Illusion of Multi-Agent Advantage](https://arxiv.org/abs/2606.13003) (2026): auto-generated MAS lose to CoT-SC at up to 10x the cost; expert-designed MAS win on truly decomposable tasks.
   - Earlier warnings: [AI Agents That Matter](https://arxiv.org/abs/2407.01502) (2024) on cost-controlled evaluation; Agentless.
4. **When multi-agent helps depends on task structure.** [Towards a Science of Scaling Agent Systems](https://arxiv.org/abs/2512.08296) (2025), 260 configurations: from +80.8% on decomposable financial reasoning to -70% on sequential planning. Coordination pays less once the single-agent baseline is strong (crossover around 45% single-agent accuracy). Tool-heavy tasks pay an overhead. Architectures without centralized verification propagate more errors. A pre-registered follow-up with a user in the loop ([Does Multi-Agent Collaboration Pay...](https://arxiv.org/abs/2610.27655), 2026) found centralized MAS worse in 12 of 13 cells (about -28 points): "for agents that serve people, the SAS is the default".
5. **How multi-agent systems fail.**
   - [MAST](https://arxiv.org/abs/2503.13657) (2025): 1,600+ traces across 7 frameworks, 14 failure modes in 3 categories (system design, inter-agent misalignment, task verification).
   - Failure attribution is hard: [Who&When](https://arxiv.org/abs/2505.00212) (2025), [Rethinking Failure Attribution](https://arxiv.org/abs/2603.25001) (2026), [Seeing the Whole Elephant](https://arxiv.org/abs/2604.22708) (2026), [Topology-conditioned diagnosis](https://arxiv.org/abs/2610.10126) (2026), [Communication Failures](https://arxiv.org/abs/2610.32060) (2026), [trajectory-analysis survey](https://arxiv.org/abs/2612.05702) (2026).
6. **Verifiers are the bottleneck of test-time scaling, and they are imperfect.** PRMs suffer label noise and reward hacking; judges have systematic biases. Compute-optimal allocation often favors Self-Consistency at low budgets and verification at higher ones. The field is moving toward agentic, tool-grounded verifiers and calibrated stopping.
7. **Auto-designed topologies** (ADAS, AFlow, MaAS, MASS) are promising but can overfit benchmarks and add complexity that does not help. Training the orchestrator or the agents is the current direction.

## Takeaways from the literature

- External signal first: tests, execution, retrieval.
- Next best: an independent critic with fresh context, ideally a different model family.
- Prefer one strong agent plus sampling/voting over homogeneous debate.
- Use orchestrator-worker only for parallelizable, context-isolating work; put verification at the orchestrator; compare against compute-matched single-agent baselines.
