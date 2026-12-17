from django.contrib import admin
from .models import PlayerProfile,EventConfig,Question,Solve,AnswerAttempt
admin.site.register(PlayerProfile)
admin.site.register(EventConfig)
@admin.register(Question)
class QuestionAdmin(admin.ModelAdmin):
 list_display=("order","title","points","is_active")
 list_editable=("points","is_active")
 ordering=("order",)
admin.site.register(Solve)
admin.site.register(AnswerAttempt)
