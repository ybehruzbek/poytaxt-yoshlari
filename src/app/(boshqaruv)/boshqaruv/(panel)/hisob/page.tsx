import { Top } from '@/components/boshqaruv/Shell'
import { MyAccount } from '@/components/boshqaruv/users/MyAccount'
import { TelegramPanel } from '@/components/boshqaruv/users/TelegramPanel'
import { requireUser, telegramSessiya } from '@/lib/boshqaruv/auth'
import { ROLE_LABEL } from '@/lib/boshqaruv/menu'
import { botYoqilgan } from '@/lib/tgchat/api'

export const metadata = { title: 'Hisobim' }

export default async function Hisob() {
  const user = await requireUser()
  return (
    <>
      <Top title="Hisobim" crumbs={[{ t: 'Hisobim' }]} />
      <div className="content">
        <MyAccount name={user.name} email={user.email} role={ROLE_LABEL[user.role] ?? user.role} />
        {botYoqilgan() && <TelegramPanel nom={user.tgId ? (user.tgName ?? 'Telegram') : null} xabar={user.tgXabar !== false} telegramda={await telegramSessiya()} />}
      </div>
    </>
  )
}
