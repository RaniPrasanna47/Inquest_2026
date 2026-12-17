from django import forms
from django.contrib.auth.models import User
from django.contrib.auth.forms import UserCreationForm,AuthenticationForm
from .models import PlayerProfile
class SignUpForm(UserCreationForm):
 name=forms.CharField(max_length=80)
 username=forms.EmailField(label="Email address")
 mobile=forms.RegexField(regex=r"^[6-9][0-9]{9}$",max_length=10)
 college=forms.CharField(max_length=150)
 class Meta:
  model=User
  fields=("name","college","username","mobile","password1","password2")
 def clean_username(self):
  email=self.cleaned_data["username"].lower()
  if User.objects.filter(username__iexact=email).exists(): raise forms.ValidationError("Email already registered.")
  return email
 def clean_mobile(self):
  v=self.cleaned_data["mobile"]
  if PlayerProfile.objects.filter(mobile=v).exists(): raise forms.ValidationError("Mobile number already registered.")
  return v
 def save(self,commit=True):
  u=super().save(commit=False); u.email=self.cleaned_data["username"].lower()
  if commit:
   u.save()
   PlayerProfile.objects.create(user=u,name=self.cleaned_data["name"],mobile=self.cleaned_data["mobile"],college=self.cleaned_data["college"])
  return u
class EmailLoginForm(AuthenticationForm):
    username = forms.EmailField(
        label="Email address",
        widget=forms.EmailInput(attrs={
            "placeholder": "Enter your email",
            "autocomplete": "email"
        })
    )

    def clean_username(self):
        return self.cleaned_data["username"].strip().lower()
