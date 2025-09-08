// 'use client'

// import { useRef } from 'react'
// import { Button } from '@/components/ui/button'
// import { Textarea } from '@/components/ui/textarea'
// import { Send, Paperclip } from 'lucide-react'
// import { createCommentAction } from '@/lib/actions'

// interface CommentFormProps {
//   ticketId: string
// }

// export function CommentForm({ ticketId }: CommentFormProps) {
//   const formRef = useRef<HTMLFormElement>(null)

//   const handleSubmit = async (formData: FormData) => {
//     try {
//       await createCommentAction(ticketId, formData)
//       // Reset form after successful submission
//       formRef.current?.reset()
//     } catch (error) {
//       console.error('Error submitting comment:', error)
//       // You could add toast notification here
//     }
//   }

//   return (
//     <form ref={formRef} action={handleSubmit} className="space-y-4">
//       <div className="flex items-start gap-4">
//         <div className="flex-shrink-0">
//           <div className="h-8 w-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-xs font-medium">
//             U
//           </div>
//         </div>
//         <div className="flex-1">
//           <Textarea
//             name="content"
//             placeholder="Type your reply..."
//             rows={3}
//             className="resize-none"
//             required
//           />
//         </div>
//       </div>
      
//       <div className="flex items-center justify-between">
//         <Button type="button" variant="outline" size="sm">
//           <Paperclip className="mr-2 h-4 w-4" />
//           Attach File
//         </Button>
        
//         <Button type="submit">
//           <Send className="mr-2 h-4 w-4" />
//           Send Reply
//         </Button>
//       </div>
//     </form>
//   )
// } 