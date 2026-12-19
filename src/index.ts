import { database, runner, runColumns, ui } from '@auto-mas/plugin-sdk/server/features'
import type { Feature } from '@auto-mas/plugin-sdk/server/features'

export default function createFeature(): Feature {
  return { id: 'home', name: '首页', description: '汇总托管、队列与当前任务', component: { inject: ['mas.ui', 'mas.database', 'mas.runner'], apply(ctx) {
    const data = database(ctx)
    const executor = runner(ctx)
    const permissions = { capability: 'workspace.manage', queries: {} } as const
    ui(ctx).scope(ctx, { id: 'dashboard', path: '/', title: '概览', icon: 'dashboard', themeIcon: 'home', description: '查看自动化运行状态和最近任务', links: [{ label: '查看任务队列', href: '/scheduler', primary: true }], components: [
      { type: 'metrics', title: '运行概览', query: 'dashboard.summary' },
      { type: 'table', title: '最近运行', query: 'dashboard.recent', columns: runColumns },
    ] }, {
      'dashboard.summary': async () => {
        const [scripts, queues, runs] = await Promise.all([
          data.list('scripts', { fields: ['id'] }), data.list('queues', { fields: ['id'] }), executor.listAsync(),
        ])
        return [
          { label: '托管脚本', value: scripts.length, detail: '已保存的脚本托管' },
          { label: '调度队列', value: queues.length, detail: '手动、定时与循环' },
          { label: '运行中', value: executor.activeRuns().filter(run => run.status === 'running').length, detail: '当前活动任务' },
          { label: '成功记录', value: runs.filter(run => run.status === 'success').length, detail: '最近 200 次运行' },
        ]
      },
      'dashboard.recent': async () => (await executor.summaryAsync()).slice(0, 8),
    }, {}, permissions)
  } } }
}
