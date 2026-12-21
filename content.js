// 个人资料与定制卡片。双语字段用 both("中文", "English")，相同的内容只写一个字符串。
const both = (zh, en) => ({ zh, en });

const profile = {
  name: both("麦浩天", "Dylan"),
  role: both("AI 产品经理", "AI Product Manager"),
  bio: both(
    "我用 Vibe Coding 把想法做成原型，\n也记录每次改动背后的取舍。",
    "I turn ideas into prototypes with vibe coding.\nI share the decisions behind each version."
  ),
  github: "DylanMak-T",
  portrait: "", // 建议照片比例 4:5
  email: "",
  resume: { zh: "", en: "" } // 例如 zh: "assets/resume.pdf"
};

// 公开仓库自动同步。需要专属文案或封面时才填写 items，也供离线时使用。
// repo 填写仓库名，image 可选。仓库的 portfolio-* 主题优先决定分类。
const categories = [
  {
    id: "projects",
    name: both("项目", "Projects"),
    cover: "assets/projects.svg",
    items: [
      {
        repo: "family-fridge-proposal",
        name: both("家庭冰箱", "Family Fridge"),
        summary: both(
          "今晚先吃什么？这份交互提案让快过期的食材先上桌。",
          "An interactive dinner planner that puts food nearing its use-by date first."
        ),
        image: "assets/family-fridge.webp"
      }
    ]
  },
  {
    id: "skills-tools",
    name: both("Skills & Tools", "Skills & Tools"),
    cover: "assets/skills-tools.svg",
    items: []
  },
  {
    id: "articles",
    name: both("文章", "Writing"),
    cover: "assets/articles.svg",
    items: []
  }
];
