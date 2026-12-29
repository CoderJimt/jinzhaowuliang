/**
 * 品牌唯一源。
 *
 * 这个文件是全站唯一可以写死品牌信息的地方：
 * 组件、布局、Schema、title 模板、页脚、robots 校验都从这里读。
 * 给客户搭站时，改完这个文件 + 换掉 src/content 下的内容，就是一个新站。
 */
export const site = {
  brand: {
    /** 主品牌，全站统一写法 */
    name: '今朝无量',
    /** 英文 / 拼音标识，进 Person.alternateName */
    altName: ['Jinzhao Wuliang', 'JZWULIANG'],
    /** 统一副标：AI带货短视频 · 独立站获客 */
    tagline: 'AI带货短视频 · 独立站获客',
    /** 统一解释句：进 meta description 默认值、Person.description */
    description:
      '用AI带货短视频沉淀真实经验，用独立站把经验变成可被搜索和引用的获客资产。',
    /** 站点根地址，不带结尾斜杠；域名变更只改这一处 */
    url: 'https://jinzhaowuliang.com',
    locale: 'zh-CN',
    /** 页脚整行，锁死口径 */
    footerLine: '今朝无量｜AI带货短视频·独立站获客',
    /** 栏目名：钩子文章归属的栏目 */
    columns: {
      notes: '今朝有数',
    },
    /** 全平台账号链接，有几个填几个；空数组时 Schema 不输出 sameAs */
    sameAs: [] as string[],
  },

  /** 导航：首页 / 案例 / 钩子文章 / 服务 / 关于 / 联系 / 资源（SOP-02） */
  nav: [
    { href: '/', label: '首页' },
    { href: '/cases/', label: '案例' },
    { href: '/notes/', label: '钩子文章' },
    { href: '/services/', label: '服务' },
    { href: '/about/', label: '关于' },
    { href: '/contact/', label: '联系' },
    { href: '/resources/', label: '资源' },
  ],

  /** 全站 CTA 文案与落点：每页只放一个主 CTA（data-cta="primary"） */
  cta: {
    diagnosis: { label: '做一次诊断', href: '/contact/#diagnosis' },
    subscribe: { label: '订阅今朝有数', href: '/resources/#subscribe' },
    cases: { label: '看案例', href: '/cases/' },
    services: { label: '看服务与边界', href: '/services/' },
  },

  forms: {
    /** Tally 嵌入地址（https://tally.so/embed/xxxx），留空则页面显示待接入说明 */
    tallyDiagnosisUrl:
      'https://tally.so/embed/gb4KMJ?alignLeft=1&hideTitle=1&transparentBackground=1',
    tallySubscribeUrl:
      'https://tally.so/embed/yXDV9d?alignLeft=1&hideTitle=1&transparentBackground=1',
    /** Tally 后台「提交后跳转」到这两个地址，用来把提交计成一次页面浏览（转化） */
    thanksDiagnosisPath: '/thanks-diagnosis/',
    thanksSubscribePath: '/thanks-subscribe/',
  },

  /** 搜索引擎站长平台验证：填平台给的 content 值；留空则不输出对应 meta */
  verification: {
    baidu: 'codeva-Ni2ZVYT3zT',
  },

  /** 不进 sitemap、输出 noindex 的路径；robots 与 pages 共用 */
  noindexPaths: ['/thanks-diagnosis/', '/thanks-subscribe/'],

  contact: {
    /** 对外邮箱，留空时联系页不渲染邮箱行 */
    email: 'hello@jinzhaowuliang.com',
    /** 对外承诺的响应时间 */
    responseTime: '工作日 1–2 个工作日内回复',
  },

  analytics: {
    /** 允许出现的外部脚本域名（verify 会检查，除此以外的第三方脚本一律报错） */
    allowedScriptOrigins: [
      'https://static.cloudflareinsights.com',
      'https://tally.so',
    ],
  },
};

export type Site = typeof site;
export type CtaKind = keyof Site['cta'];
