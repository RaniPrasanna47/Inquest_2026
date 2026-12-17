from django.conf import settings
from django.db import models
from django.utils import timezone
class PlayerProfile(models.Model):
 user=models.OneToOneField(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="profile")
 name=models.CharField(max_length=80)
 mobile=models.CharField(max_length=10,unique=True)
 college=models.CharField(max_length=150)
 def __str__(self): return self.name
class EventConfig(models.Model):
 name=models.CharField(max_length=100,default="Inquest")
 start_at=models.DateTimeField(default=timezone.now)
 end_at=models.DateTimeField(null=True,blank=True)
 is_enabled=models.BooleanField(default=True)
 def __str__(self): return self.name
 @classmethod
 def current(cls):
  obj=cls.objects.order_by("-id").first()
  return obj or cls.objects.create()
class Question(models.Model):
 order=models.PositiveIntegerField(unique=True)
 title=models.CharField(max_length=120,blank=True)
 prompt=models.TextField()
 answer=models.CharField(max_length=200)
 hint=models.TextField(blank=True)
 image=models.ImageField(upload_to="clues/",blank=True,null=True)
 audio=models.FileField(upload_to="clues/audio/",blank=True,null=True)
 points=models.PositiveIntegerField(default=1)
 is_active=models.BooleanField(default=True)
 @property
 def question(self): return self.prompt
 @property
 def message(self): return self.hint
 @property
 def audio_question(self): return self.audio
 def __str__(self): return f"Level {self.order}: {self.title or self.prompt[:40]}"
class Solve(models.Model):
 user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE,related_name="solves")
 question=models.ForeignKey(Question,on_delete=models.CASCADE)
 solved_at=models.DateTimeField(auto_now_add=True)
 class Meta:
  constraints=[models.UniqueConstraint(fields=["user","question"],name="unique_player_question")]
class AnswerAttempt(models.Model):
 user=models.ForeignKey(settings.AUTH_USER_MODEL,on_delete=models.CASCADE)
 question=models.ForeignKey(Question,on_delete=models.CASCADE)
 submitted_at=models.DateTimeField(auto_now_add=True)
 is_correct=models.BooleanField(default=False)
