package storyteller

import (
	"fmt"

	storytellerModel "faryne.dev/model/entity/storyteller"
	notifyService "faryne.dev/service/storytellernotify"
)

// 討論版的通知：開新串通知作品擁有者，回覆通知發串者與被回覆的人。
// 跟作者貼文的留言通知一樣是附屬動作：同步發送，送不出去只記 log，不影響開串／留言本身。

type discussionRecipient struct {
	UserID uint64
	Kind   storytellerModel.NotificationKind
	// OwnComment 是收件人自己被回覆的那則留言（只有 discussion.replied 有）
	OwnComment *storytellerModel.Comment
}

// discussionRecipients 決定一個討論版事件要通知誰：
//   - 開新串（comment 為 nil）：作品擁有者收 discussion.created。
//   - 回覆：被回覆的留言者（reply_to 那則與所屬的頂層留言）收 discussion.replied，
//     發串者若不在其中收 discussion.commented。
//
// 同一帳號只收一則（優先 replied），自己的動作不通知自己。只通知這幾個人，
// 不擴散到「所有在這串留過言的人」，熱門串才不會每則回覆都洗一輪通知。
//
// 作品不是公開的（僅限連結）時只通知擁有者：其他人沒有分享 token，打不開通知裡的連結。
func discussionRecipients(project *storytellerModel.Project, thread *storytellerModel.DiscussionThread, comment, parent, replyTo *storytellerModel.Comment) []discussionRecipient {
	actorID := thread.UserID
	if comment != nil {
		actorID = comment.UserID
	}
	ownerOnly := project.Visibility != storytellerModel.ProjectVisibilityPublic
	recipients := make([]discussionRecipient, 0, 3)
	seen := map[uint64]bool{actorID: true}
	add := func(userID uint64, kind storytellerModel.NotificationKind, own *storytellerModel.Comment) {
		if seen[userID] || (ownerOnly && userID != project.UserID) {
			return
		}
		seen[userID] = true
		recipients = append(recipients, discussionRecipient{UserID: userID, Kind: kind, OwnComment: own})
	}
	if comment == nil {
		add(project.UserID, storytellerModel.NotificationKindDiscussionCreated, nil)
		return recipients
	}
	if replyTo != nil {
		add(replyTo.UserID, storytellerModel.NotificationKindDiscussionReplied, replyTo)
	}
	if parent != nil {
		add(parent.UserID, storytellerModel.NotificationKindDiscussionReplied, parent)
	}
	add(thread.UserID, storytellerModel.NotificationKindDiscussionCommented, nil)
	return recipients
}

// notifyDiscussion 發討論版的通知。comment 為 nil 代表開新串，否則是在 thread 底下的一則回覆
// （parent／replyTo 是它回覆的對象，頂層回覆兩者都是 nil）。摘要都先遮蔽劇透／R18。
func (s *Service) notifyDiscussion(project *storytellerModel.Project, thread *storytellerModel.DiscussionThread, comment, parent, replyTo *storytellerModel.Comment) {
	recipients := discussionRecipients(project, thread, comment, parent, replyTo)
	if len(recipients) == 0 {
		return
	}
	// actor 是這次動作的人；subject 是這次事件本身，拿來當 group key 避免同一事件重複通知
	actor, body, subject := thread.Identity(), thread.Body, thread.PublicID
	if comment != nil {
		actor, body, subject = comment.Identity(), comment.Body, comment.PublicID
	}
	book, err := loadIdentityBook(s.repo, []storytellerModel.AuthorIdentityKey{actor})
	if err != nil {
		sendFollowNotification(notifyService.Input{Kind: recipients[0].Kind, UserID: recipients[0].UserID}, err)
		return
	}
	name := book.displayName(actor)
	inputs := make([]notifyService.Input, 0, len(recipients))
	for _, recipient := range recipients {
		payload := storytellerModel.NotificationPayload{
			Body: postExcerpt(body), Actor: book.snapshot(actor),
			ProjectPublicID: project.PublicID, ProjectSlug: project.Slug, ProjectName: project.Name,
			DiscussionPublicID: thread.PublicID, DiscussionTitle: thread.Title,
			Internal: &storytellerModel.NotificationInternal{ActorUserID: actor.UserID, ActorProfileID: actor.ProfileID},
		}
		// Title 是通用的文字摘要（給不認識這個類型的前端與之後的推播用）；網站自己用多語系文案組標題
		switch recipient.Kind {
		case storytellerModel.NotificationKindDiscussionCreated:
			payload.Title = fmt.Sprintf("%s 在《%s》開了新討論「%s」", name, project.Name, thread.Title)
		case storytellerModel.NotificationKindDiscussionReplied:
			payload.Title, payload.ParentExcerpt = name+" 回覆了你的留言", postExcerpt(recipient.OwnComment.Body)
		default:
			payload.Title = fmt.Sprintf("%s 回覆了你的討論「%s」", name, thread.Title)
		}
		inputs = append(inputs, notifyService.Input{
			UserID: recipient.UserID, Kind: recipient.Kind, Payload: payload,
			GroupKey: fmt.Sprintf("%s:%s", recipient.Kind, subject),
		})
	}
	if err := notifyService.NewService().Notify(inputs); err != nil {
		sendFollowNotification(inputs[0], err)
	}
}
