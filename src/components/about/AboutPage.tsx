import Link from "next/link";
import AboutEffects from "./AboutEffects";

export interface FrontierNote {
  id: string;
  label: string;
  note: string;
}

export const FRONTIER_NOTES: readonly FrontierNote[] = [
  { id: "gpt", label: "GPT", note: "GPT：日常用来拆解复杂问题、核对思路和做方案对比的老搭档。" },
  { id: "claude", label: "Claude", note: "Claude：写长代码、做重构和连续多步推理时最信任的主力模型。" },
  { id: "gemini", label: "Gemini", note: "Gemini：看大仓库、处理长上下文和多模态资料时非常好用。" },
  { id: "deepseek", label: "DeepSeek", note: "DeepSeek：一直重点关注和实测的国产推理模型，性价比与开源生态都很亮眼。" },
  { id: "claude-code", label: "Claude Code", note: "Claude Code：终端里直接读代码、改文件、跑命令，改变了我的日常开发方式。" },
  { id: "codex", label: "Codex", note: "Codex：适合把独立任务交给它异步实现和自查，用来做交叉验证很省心。" },
  { id: "antigravity", label: "Antigravity", note: "Antigravity：最近深度在用的 Agent 开发环境，前后端联调、查页面和部署都很顺手。" },
  { id: "orca", label: "Orca", note: "Orca：用来管理多分支并行和多个 Agent 协作，同时推进几条线也不容易乱。" },
  { id: "cc-gui", label: "CC GUI", note: "CC GUI：给终端 Agent 加上直观的可视化交互，切换会话和看进度更轻松。" },
  { id: "harness", label: "Harness", note: "Agent Harness：我最关心的工程层——怎么喂上下文、接工具、做校验，让 Agent 真正稳定干活。" },
];

function WordNode({ id }: { id: string }) {
  const item = FRONTIER_NOTES.find(n => n.id === id)!;
  return (
    <button
      type="button"
      className="ab-word"
      data-ab-token={item.id}
      data-ab-note={item.note}
    >
      {item.label}
    </button>
  );
}

export default function AboutPage() {
  return (
    <main className="about-page ab-root" aria-label="关于我">
      {/* 顶部自我介绍 */}
      <section className="ab-hero">
        <div className="ab-hero-bg" aria-hidden="true">
          <div className="page-aurora page-aurora--soft"><i /><i /><i /></div>
        </div>

        <div className="ab-container">
          <div className="ab-hero-grid">
            <div className="ab-hero-copy">
              <p className="ab-eyebrow">关于我 · Agent 方向</p>

              <h1 className="ab-title">你好，我是爱学习的丁真</h1>

              <p className="ab-lead">
                一直泡在 AI 一线的 Agent 方向开发者，信奉「代码修身论」——健身、注意力、表达，想做一个身强体健、既懂业务又懂技术的个人开发者。
              </p>

              {/* 轻盈流光在文字行间穿梭的正文区 */}
              <div className="ab-story" data-ab-weave>
                <svg className="ab-weave-svg" aria-hidden="true" />
                <p className="ab-story-p">
                  AI 这两年变化太快，我不太习惯只看二手资讯，更喜欢新东西一出来就自己装上跑一遍。
                  从日常主力对比的 <WordNode id="gpt" />、<WordNode id="claude" />、<WordNode id="gemini" /> 和{" "}
                  <WordNode id="deepseek" />，到写代码离不开的{" "}
                  <WordNode id="claude-code" />、<WordNode id="codex" />、<WordNode id="antigravity" />、
                  <WordNode id="orca" />、<WordNode id="cc-gui" />，再到自己折腾各种 Agent{" "}
                  <WordNode id="harness" />——我一直在摸索怎么把它们真正用稳、用顺，而不是只停留在好看的演示上。
                </p>
                <p className="ab-story-p">
                  这个博客就是我一边学、一边改出来的。里面有平时记下的技术笔记、踩过的坑，也有亲手测过的一批 AI 工具整理。
                  如果你正好是来面试我的，顺着这几页逛一逛，大概就能了解我平时是怎么想问题、怎么写代码的。
                </p>

                <div className="ab-note-bar" aria-live="polite">
                  <span className="ab-note-dot" aria-hidden="true" />
                  <span className="ab-note-text" data-ab-readout>
                    {FRONTIER_NOTES[6].note}
                  </span>
                </div>
              </div>

              <div className="ab-actions">
                <Link className="ab-btn ab-btn--primary" href="/resume/">
                  <span>看看我的简历</span>
                  <span aria-hidden="true">→</span>
                </Link>
                <Link className="ab-btn" href="/moments/tech/">
                  <span>技术学习记录</span>
                </Link>
                <Link className="ab-btn" href="/tools/">
                  <span>整理过的 AI 工具</span>
                </Link>
              </div>
            </div>

            {/* 右侧简洁名片 */}
            <aside className="ab-card-me">
              <div className="ab-avatar-wrap">
                <span className="ab-avatar-ring" aria-hidden="true" />
                <img
                  className="ab-avatar-img"
                  src="/sites/yihanglizi-cn-bc4c2f76/shared/avatar.webp"
                  alt="爱学习的丁真头像"
                  width={280}
                  height={280}
                  loading="eager"
                  decoding="async"
                />
              </div>

              <dl className="ab-facts">
                <div>
                  <dt>主攻方向</dt>
                  <dd className="is-accent">AI Agent 工程</dd>
                </div>
                <div>
                  <dt>代码修身论</dt>
                  <dd>健身 · 注意力 · 表达</dd>
                </div>
                <div>
                  <dt>常用模型</dt>
                  <dd>GPT · Claude · Gemini · DeepSeek</dd>
                </div>
                <div>
                  <dt>常用工具</dt>
                  <dd>Antigravity · Codex · Orca · CC GUI</dd>
                </div>
                <div>
                  <dt>个人目标</dt>
                  <dd>身强体健，既懂业务又懂技术</dd>
                </div>
                <div>
                  <dt>个人签名</dt>
                  <dd>依旧未来可期</dd>
                </div>
              </dl>
            </aside>
          </div>
        </div>
      </section>

      {/* 平时都在折腾什么 */}
      <section className="ab-section">
        <div className="ab-container">
          <header className="ab-sec-head">
            <h2>平时都在折腾什么</h2>
            <p>不追虚的概念，主要围着这三件事动手实践。</p>
          </header>

          <div className="ab-grid-3">
            <article className="ab-box">
              <h3>盯紧最前沿的模型</h3>
              <p>
                GPT、Claude、Gemini、DeepSeek 每次有新版本出来，我基本都会拿手头的真实代码和问题去试一圈。
                比起看榜单分数，我更在意它们在复杂长对话、改代码和调工具时稳不稳、边界在哪里、什么场景该切哪个模型。
              </p>
            </article>

            <article className="ab-box">
              <h3>把 AI 工具用进真实开发</h3>
              <p>
                Claude Code、Codex、Antigravity、Orca、CC GUI 这些工具我不是装完吃灰，而是真的用来做需求拆解、
                多分支并行改动、自动查错和上线回归，一直在打磨自己顺手的人机配合节奏。
              </p>
            </article>

            <article className="ab-box">
              <h3>琢磨 Agent Harness</h3>
              <p>
                用得越多越觉得，光靠大模型裸跑很难把复杂活干稳。所以最近花了很多心思在 Harness 这一层——
                上下文怎么组织、工具怎么设计、跑偏了怎么兜底、改完怎么自动验收，让 Agent 真能把事情稳稳落地。
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 代码修身论 */}
      <section className="ab-section">
        <div className="ab-container">
          <header className="ab-sec-head">
            <h2>代码修身论</h2>
            <p>写代码不只是写功能，底子是把人修好——做一个身强体健、既懂业务又懂技术的个人开发者。</p>
          </header>

          <div className="ab-grid-3">
            <article className="ab-box">
              <h3>健身 · 身强体健</h3>
              <p>
                长期泡在电脑前，体力和精力才是最硬的底气。规律训练、保持好体魄，不靠透支身体换短期进度，才能一直稳稳待在一线打硬仗。
              </p>
            </article>

            <article className="ab-box">
              <h3>注意力 · 专注深耕</h3>
              <p>
                AI 资讯每天都在刷屏，真正稀缺的是不被带偏的注意力。把精力留给值得啃透的技术、真实的业务问题和能跑通的作品，少焦虑、多落地。
              </p>
            </article>

            <article className="ab-box">
              <h3>表达 · 既懂业务又懂技术</h3>
              <p>
                写完代码不算结束，能听懂业务真正要解决什么痛点、把复杂方案用大白话讲清楚，技术才算用在了刀刃上。这个博客也是我持续练习清晰表达的地方。
              </p>
            </article>
          </div>
        </div>
      </section>

      {/* 写给面试官的几句实在话 */}
      <section className="ab-section ab-section--last">
        <div className="ab-container">
          <div className="ab-letter">
            <header className="ab-letter-head">
              <h2>写给来访的面试官</h2>
              <p>如果只用三句话概括我干活的习惯，大概是这样：</p>
            </header>

            <ul className="ab-letter-list">
              <li>
                <strong>先上手，再评价</strong>
                <span>看到新模型或新 Agent 方案，习惯直接找个真实需求跑通一遍，这个网站里的很多交互和移动端适配也是这么一点点磨出来的。</span>
              </li>
              <li>
                <strong>重结果，也重兜底</strong>
                <span>清楚 AI 输出天然带波动，所以改完代码一定会过类型检查、构建、真实浏览器和手机端验收，不靠感觉交付。</span>
              </li>
              <li>
                <strong>保持好奇，跟得上变化</strong>
                <span>AI 领域每隔几个月就会换一轮玩法，我挺享受待在一线不断试新工具、拆新思路，把前沿能力尽快变成手里能用的东西。</span>
              </li>
            </ul>

            <nav className="ab-letter-links" aria-label="延伸阅读">
              <Link href="/resume/">查看完整简历 →</Link>
              <Link href="/moments/tech/">翻翻技术笔记 →</Link>
              <Link href="/tools/">看我整理的 21 款 AI 工具 →</Link>
              <a href="https://crm.helson.top/" target="_blank" rel="noopener noreferrer">看看做过的项目 ↗</a>
            </nav>
          </div>
        </div>
      </section>

      <AboutEffects />
    </main>
  );
}
