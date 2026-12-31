import { columns, database, runner, runColumns, ui } from '@auto-mas/plugin-sdk/server/features'
import type { Feature } from '@auto-mas/plugin-sdk/server/features'

/** `mas.scheduler` 里这一页用到的部分。 */
type Scheduler = { upcoming(): Promise<{ queueId: string; queueName: string; at: string }[]> }

export default function createFeature(): Feature {
  return { id: 'home', name: '首页', description: '汇总托管、队列与当前任务', component: { inject: ['mas.ui', 'mas.database', 'mas.runner'], want: ['mas.scheduler'], apply(ctx) {
    const data = database(ctx)
    const executor = runner(ctx)
    ui(ctx).scope(ctx, { id: 'dashboard', path: '/', title: '概览', icon: 'dashboard', themeIcon: 'home', description: '查看自动化运行状态和最近任务', links: [{ label: '查看任务队列', href: '/scheduler', primary: true }], components: [
      { type: 'metrics', title: '运行概览', query: 'dashboard.summary' },
      { type: 'table', title: '最近运行', query: 'dashboard.recent', columns: runColumns.filter(column => column.key !== 'finished') },
      { type: 'table', title: '正在运行', query: 'dashboard.active', aside: true, columns: columns(['name', '托管'], ['started', '开始时间']) },
      { type: 'table', title: '下次触发', query: 'dashboard.upcoming', aside: true, columns: columns(['name', '队列'], ['at', '时间']) },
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
      'dashboard.active': async () => executor.activeRuns().filter(run => run.status === 'running')
        .map(({ id, name, started }) => ({ id, name, started })),
      // 每个队列只列最近的一次。
      'dashboard.upcoming': async () => {
        const scheduler = ctx.get('mas.scheduler') as Scheduler | undefined
        const upcoming = await scheduler?.upcoming() ?? []
        return upcoming.filter((entry, index) => upcoming.findIndex(other => other.queueId === entry.queueId) === index)
          .slice(0, 8).map(entry => ({ id: entry.queueId, name: entry.queueName, at: entry.at }))
      },
    }, {}, { level: 3 })
  } } }
}
