import { chatService } from '../../../services/chat.service'
import { ChatThread } from '../pfa-chat/ChatThread'
import { Page, PageHeader } from '../pfa-ui'

/** PFA Full → Chat contabil: conversația cu contabilul alocat. */
export function AccountantChatTab() {
  return (
    <Page>
      <PageHeader title="Chat contabil" />
      <ChatThread
        getRoom={chatService.getAccountantRoom}
        title="Contabilul tău"
        hours={[10, 15]}
        noAgentText="Chatul se deschide când un contabil îți preia contul."
      />
    </Page>
  )
}

