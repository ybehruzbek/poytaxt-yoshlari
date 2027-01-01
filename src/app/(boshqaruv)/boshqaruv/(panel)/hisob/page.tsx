import { Top } from '@/components/boshqaruv/Shell'
import { IkkiBosqich } from '@/components/boshqaruv/users/IkkiBosqich'
import { MyAccount } from '@/components/boshqaruv/users/MyAccount'
import { TelegramPanel } from '@/components/boshqaruv/users/TelegramPanel'
import { getPayloadClient, requireUser, telegramSessiya } from '@/lib/boshqaruv/auth'
import { ROLE_LABEL } from '@/lib/boshqaruv/menu'
import { type IkkiXodim, yoqilgan } from '@/lib/ikki-bosqich'
import { botYoqilgan } from '@/lib/tgchat/api'

export const metadata = { title: 'Hisobim' }

export default async function Hisob() {
  const user = await requireUser()
  const telegramda = await telegramSessiya()
  const x = botYoqilgan() ? ((await (await getPayloadClient()).db.findOne({ collection: 'users', where: { id: { equals: user.id } } })) as unknown as IkkiXodim | null) : null
  return (
    <>
      <Top title="Hisobim" crumbs={[{ t: 'Hisobim' }]} />
      <div className="content">
        <MyAccount name={user.name} email={user.email} role={ROLE_LABEL[user.role] ?? user.role} />
        {botYoqilgan() && <TelegramPanel nom={user.tgId ? (user.tgName ?? 'Telegram') : null} xabar={user.tgXabar !== false} telegramda={telegramda} ikki={yoqilgan(x)} />}
        {x && <IkkiBosqich yoqilgan={yoqilgan(x)} zaxira={x.tgIkki?.zaxira.length ?? 0} telegram={!!user.tgId} telegramda={telegramda} />}
      </div>
    </>
  )
}
