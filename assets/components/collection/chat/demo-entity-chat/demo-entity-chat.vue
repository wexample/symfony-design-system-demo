<script>
import AbstractEntityChat from '@wexample/symfony-design-system/components/collection/chat/abstract-entity-chat/abstract-entity-chat.vue';
import DemoMessage from '../../../../Entity/DemoMessage';

const ICON_BY_TYPE = {
  assistant: 'ph:bold/robot',
  error: 'ph:bold/warning-circle',
  system: 'ph:bold/info',
  tool: 'ph:bold/wrench',
  user: 'ph:bold/user'
};

// What the server publishes on the room's topic when a message is written.
const EVENT_MESSAGE_CREATED = 'demo-message-created';

export default {
  extends: AbstractEntityChat,

  template: '#vue-template-wexample-symfony-design-system-demo-bundle-components-collection-chat-demo-entity-chat-demo-entity-chat',

  props: {
    // The room the thread is held in. The page makes it and names it, and it is
    // also the only thing the browser can subscribe to before a message exists.
    roomId: {
      type: String,
      required: true
    }
  },

  data() {
    return {
      answering: { model: 'small', effort: 'medium' }
    };
  },

  methods: {
    // As a chat with an agent has them: here nothing answers with them.
    getStatusItems() {
      return [
        { key: 'context', kind: 'gauge', label: 'Context', value: 124000, max: 200000, warnAt: 160000 },
        {
          key: 'model',
          kind: 'choice',
          label: 'Model',
          value: this.answering.model,
          options: [{ value: 'small', label: 'Small' }, { value: 'large', label: 'Large' }]
        },
        {
          key: 'effort',
          kind: 'choice',
          label: 'Effort',
          value: this.answering.effort,
          options: ['low', 'medium', 'high'].map((value) => ({ value, label: value }))
        }
      ];
    },

    onStatusChange({ key, value }) {
      this.answering[key] = value;
    },

    getEntityClass() {
      return DemoMessage;
    },

    getEntitiesFetchParams() {
      return {
        query: {
          room: this.roomId
        }
      };
    },

    getPageLength() {
      return 20;
    },

    startsAtLastPage() {
      return true;
    },

    // A message has no author of its own: who spoke is its type.
    getMessageAuthor(entity) {
      return this.trans(`@vue::author.${entity.type}`);
    },

    getMessageContent(entity) {
      return entity.body ?? '';
    },

    getMessageDate(entity) {
      return entity.dateCreated ?? null;
    },

    getMessageIcon(entity) {
      return ICON_BY_TYPE[entity.type] ?? ICON_BY_TYPE.user;
    },

    getMessageVariant(entity) {
      return entity.type;
    },

    buildMessageEntity(content) {
      return new DemoMessage({
        room: this.roomId,
        body: content
      });
    },

    getLiveThread() {
      return {
        entityName: 'demo-room',
        id: this.roomId,
        event: EVENT_MESSAGE_CREATED
      };
    }
  }
};
</script>
