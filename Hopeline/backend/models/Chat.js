const BaseModel = require('./BaseModel');

class Chat extends BaseModel {
  constructor() {
    super('chat_messages');
  }

  async getSessionMessages(sessionId, limit = 50) {
    try {
      const messages = await this.db.all(`
        SELECT * FROM chat_messages 
        WHERE session_id = ? 
        ORDER BY created_at ASC 
        LIMIT ?
      `, [sessionId, limit]);
      
      return messages.map(message => ({
        ...message,
        metadata: message.metadata ? JSON.parse(message.metadata) : null
      }));
    } catch (error) {
      console.error('Error getting session messages:', error);
      throw error;
    }
  }

  async getUserMessages(userId, limit = 100) {
    try {
      const messages = await this.db.all(`
        SELECT * FROM chat_messages 
        WHERE user_id = ? 
        ORDER BY created_at DESC 
        LIMIT ?
      `, [userId, limit]);
      
      return messages.map(message => ({
        ...message,
        metadata: message.metadata ? JSON.parse(message.metadata) : null
      }));
    } catch (error) {
      console.error('Error getting user messages:', error);
      throw error;
    }
  }

  async addMessage(messageData) {
    try {
      // Ensure metadata is JSON string if provided
      if (messageData.metadata && typeof messageData.metadata === 'object') {
        messageData.metadata = JSON.stringify(messageData.metadata);
      }

      const message = await this.create(messageData);
      
      // Parse metadata back for response
      if (message.metadata) {
        message.metadata = JSON.parse(message.metadata);
      }
      
      return message;
    } catch (error) {
      console.error('Error adding message:', error);
      throw error;
    }
  }

  async deleteSessionMessages(sessionId) {
    try {
      const result = await this.db.run(
        'DELETE FROM chat_messages WHERE session_id = ?',
        [sessionId]
      );
      return result.changes;
    } catch (error) {
      console.error('Error deleting session messages:', error);
      throw error;
    }
  }

  async deleteUserMessages(userId) {
    try {
      const result = await this.db.run(
        'DELETE FROM chat_messages WHERE user_id = ?',
        [userId]
      );
      return result.changes;
    } catch (error) {
      console.error('Error deleting user messages:', error);
      throw error;
    }
  }

  async getChatStats() {
    try {
      const totalMessages = await this.count();
      const uniqueSessions = await this.db.get(
        'SELECT COUNT(DISTINCT session_id) as count FROM chat_messages'
      );
      const uniqueUsers = await this.db.get(
        'SELECT COUNT(DISTINCT user_id) as count FROM chat_messages WHERE user_id IS NOT NULL'
      );

      return {
        totalMessages,
        uniqueSessions: uniqueSessions.count,
        uniqueUsers: uniqueUsers.count,
        averageMessagesPerSession: Math.round(totalMessages / (uniqueSessions.count || 1))
      };
    } catch (error) {
      console.error('Error getting chat stats:', error);
      throw error;
    }
  }

  async getRecentSessions(limit = 10) {
    try {
      const sessions = await this.db.all(`
        SELECT 
          session_id,
          COUNT(*) as message_count,
          MAX(created_at) as last_message,
          MIN(created_at) as first_message
        FROM chat_messages 
        GROUP BY session_id 
        ORDER BY last_message DESC 
        LIMIT ?
      `, [limit]);

      return sessions;
    } catch (error) {
      console.error('Error getting recent sessions:', error);
      throw error;
    }
  }

  // Analyze conversation sentiment (basic implementation)
  async analyzeSentiment(sessionId) {
    try {
      const messages = await this.getSessionMessages(sessionId);
      const userMessages = messages.filter(m => m.role === 'user');
      
      // Simple keyword-based sentiment analysis
      const negativeWords = ['sad', 'depressed', 'anxious', 'worried', 'scared', 'angry', 'hurt', 'pain', 'hopeless'];
      const positiveWords = ['happy', 'good', 'better', 'great', 'wonderful', 'hope', 'grateful', 'thankful', 'excited'];
      
      let negativeCount = 0;
      let positiveCount = 0;
      
      userMessages.forEach(message => {
        const text = message.message.toLowerCase();
        negativeWords.forEach(word => {
          if (text.includes(word)) negativeCount++;
        });
        positiveWords.forEach(word => {
          if (text.includes(word)) positiveCount++;
        });
      });

      let sentiment = 'neutral';
      if (negativeCount > positiveCount) {
        sentiment = 'negative';
      } else if (positiveCount > negativeCount) {
        sentiment = 'positive';
      }

      return {
        sentiment,
        positiveScore: positiveCount,
        negativeScore: negativeCount,
        messageCount: userMessages.length
      };
    } catch (error) {
      console.error('Error analyzing sentiment:', error);
      throw error;
    }
  }
}

module.exports = new Chat();
